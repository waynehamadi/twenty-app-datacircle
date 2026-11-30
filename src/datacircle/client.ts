// The calls to Datacircle's open API: https://api.datacircle.dev/v1 (its spec: https://api.datacircle.dev/v1/openapi.json).

/** The API's address. */
export const BASE_URL = 'https://api.datacircle.dev/v1';

/** This app's version, sent in each call's User-Agent. */
export const VERSION = '0.1.0';

/** The stable codes a failed call carries, so an agent or a workflow routes on them, never on the message. */
export type DatacircleErrorCode =
  /** No API or provider has this slug (404). */
  | 'DATACIRCLE_NOT_FOUND'
  /** A parameter out of its range (400), or one the function needs left out: the message says what it must be. */
  | 'DATACIRCLE_INVALID_ARGS'
  /** More than 60 calls a minute from one address, still so after one short wait. */
  | 'DATACIRCLE_RATE_LIMIT'
  /** The network failed, or the API answered 5xx or something that is no JSON. */
  | 'DATACIRCLE_UNAVAILABLE';

/** A failed call: the API's own words in the message, a stable code beside it. */
export class DatacircleError extends Error {
  constructor(
    message: string,
    readonly code: DatacircleErrorCode,
    readonly status?: number,
  ) {
    super(message);
    this.name = 'DatacircleError';
  }
}

export type Answer = Record<string, unknown>;
type Query = Record<string, string | number | undefined>;

// A function runs for 30 s at most: a 429 is waited for once when its Retry-After fits in this.
const LONGEST_WAIT_S = 10;
// Each call's own bound, so a slow answer fails in words before the runtime kills the function.
const CALL_TIMEOUT_MS = 12_000;

/** Calls one path of the API and gives its JSON. */
export async function get<T = Answer>(path: string, query: Query = {}): Promise<T> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== '') params.set(key, String(value));
  }
  const search = params.toString();
  const url = BASE_URL + path + (search !== '' ? '?' + search : '');
  const headers = { Accept: 'application/json', 'User-Agent': `datacircle-twenty/${VERSION}` };
  for (let attempt = 0; ; attempt++) {
    let response: Response;
    let text: string;
    try {
      response = await fetch(url, { method: 'GET', headers, signal: AbortSignal.timeout(CALL_TIMEOUT_MS) });
      text = await response.text();
    } catch (error) {
      throw new DatacircleError(`datacircle: ${(error as Error).message}`, 'DATACIRCLE_UNAVAILABLE');
    }
    if (response.status === 429 && attempt === 0) {
      const wait = Number.parseInt(response.headers.get('Retry-After') ?? '', 10);
      if (wait >= 1 && wait <= LONGEST_WAIT_S) {
        await new Promise((resolve) => setTimeout(resolve, wait * 1000));
        continue;
      }
    }
    if (response.status >= 400 && response.status < 500) {
      let message = `${response.status} ${response.statusText}`.trim();
      try {
        const body = JSON.parse(text) as { error?: unknown };
        if (typeof body.error === 'string' && body.error !== '') message = body.error;
      } catch {
        // Not JSON: the status is the message.
      }
      const code =
        response.status === 404
          ? 'DATACIRCLE_NOT_FOUND'
          : response.status === 429
            ? 'DATACIRCLE_RATE_LIMIT'
            : 'DATACIRCLE_INVALID_ARGS';
      throw new DatacircleError(message, code, response.status);
    }
    if (!response.ok) {
      throw new DatacircleError(
        `datacircle: ${response.status} ${response.statusText}`.trim(),
        'DATACIRCLE_UNAVAILABLE',
        response.status,
      );
    }
    try {
      return JSON.parse(text) as T;
    } catch {
      throw new DatacircleError('datacircle: the answer is no JSON', 'DATACIRCLE_UNAVAILABLE', response.status);
    }
  }
}

// A plan holds about 90 keys (its terms of use, its aggregators...): these choose a plan, the rest is on its page.
const PLAN_KEYS = ['api', 'rank', 'provider', 'plan', 'score', 'perThousand', 'notFoundPerThousand', 'billing', 'pay',
  'currency', 'units', 'unit', 'strengths', 'latencyMs', 'page', 'pricingPage', 'docs'];

/** The keys kept of an item, those whose value is null left out. */
export function brief(item: Answer, keys: readonly string[]): Answer {
  const kept: Answer = {};
  for (const key of keys) {
    if (item[key] !== undefined && item[key] !== null) kept[key] = item[key];
  }
  return kept;
}

export function briefPlans(plans: unknown): Answer[] {
  return objects(plans).map((plan) => brief(plan, PLAN_KEYS));
}

export function objects(value: unknown): Answer[] {
  return Array.isArray(value)
    ? value.filter((item): item is Answer => typeof item === 'object' && item !== null)
    : [];
}

/** The API's rule for a slug: the name in lowercase letters and digits, the rest a hyphen. */
export function slugify(name: string): string {
  return name
    .normalize('NFKD')
    .replace(/\p{Mn}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}
