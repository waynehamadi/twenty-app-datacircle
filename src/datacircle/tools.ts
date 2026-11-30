// The four functions on Datacircle's open API: their inputs (one JSON Schema for Twenty's AI and its workflow builder), their
// outputs for the workflow builder, and their runs. A failure is thrown in the API's words: Twenty's AI reads it as the tool's
// error and a workflow step fails with it.

import { type InputJsonSchema } from 'twenty-sdk/logic-function';

import { type Answer, DatacircleError, brief, briefPlans, get, objects, slugify } from 'src/datacircle/client';

// The names Twenty's AI calls the functions by: app_ and the function's name, _ for each other character.
export const TOOL_NAMES = {
  listApis: 'app_datacircle_list_apis',
  bestPlans: 'app_datacircle_best_plans',
  searchPlans: 'app_datacircle_search_plans',
  getProvider: 'app_datacircle_get_provider',
} as const;

// Tells an agent that sent a provider's name to an API's function where a provider's plans are.
const FOR_PROVIDER = `A provider's plans: ${TOOL_NAMES.searchPlans} with its name as query, like bright data, or ${TOOL_NAMES.getProvider}.`;

// What a workflow's later steps can map: the keys each function gives.
const PLAN_OUTPUT: InputJsonSchema = {
  type: 'object',
  properties: {
    api: { type: 'string', label: 'API' },
    rank: { type: 'number', label: 'Rank' },
    provider: { type: 'string', label: 'Provider' },
    plan: { type: 'string', label: 'Plan' },
    score: { type: 'number', label: 'Score' },
    perThousand: { type: 'number', label: '$ per 1,000' },
    page: { type: 'string', label: 'Page' },
  },
};

export const LIST_APIS = {
  description:
    "Lists the GTM APIs on Datacircle's sheet (https://datacircle.dev). GTM means go-to-market. GTM APIs are the APIs sales and marketing teams use. Gives each API's slug, how many plans and providers it has and its best plan. Call it first to find an API's slug.",
  input: {
    type: 'object',
    properties: {
      query: {
        type: 'string',
        label: 'Words of the API name',
        description:
          "Words of the API's name or slug, like email or linkedin profile: the APIs that hold the most of them come first. The sheet's order when left out",
      },
      limit: {
        type: 'integer',
        minimum: 1,
        maximum: 200,
        label: 'How many APIs',
        description: 'How many APIs to give, 1 to 200. 20 when left out: the sheet has about 170',
      },
    },
  } satisfies InputJsonSchema,
  output: {
    type: 'object',
    properties: {
      total: { type: 'number', label: 'APIs found' },
      apis: {
        type: 'array',
        label: 'APIs',
        items: {
          type: 'object',
          properties: {
            api: { type: 'string', label: 'API' },
            slug: { type: 'string', label: 'Slug' },
            plans: { type: 'number', label: 'Plans' },
            providers: { type: 'number', label: 'Providers' },
            bestPage: { type: 'string', label: 'Best page' },
            sheetPage: { type: 'string', label: 'Sheet page' },
          },
        },
      },
      note: { type: 'string', label: 'Note' },
    },
  } satisfies InputJsonSchema,
};

export const BEST_PLANS = {
  description:
    "Gives an API's plans best first by their score out of 100 on Datacircle's benchmark (https://datacircle.dev), each with its rank, provider, plan, $ per 1,000 calls and its page. perThousand is a plan's price of 1,000 items in dollars, pay the plan's whole price in its currency.",
  input: {
    type: 'object',
    properties: {
      slug: {
        type: 'string',
        label: 'API slug',
        description: `The API's slug, like email-finder or linkedin-profile, as ${TOOL_NAMES.listApis} gives it`,
      },
      limit: {
        type: 'integer',
        minimum: 1,
        maximum: 50,
        label: 'How many plans',
        description: 'How many plans to give, 1 to 50. 10 when left out',
      },
    },
    required: ['slug'],
  } satisfies InputJsonSchema,
  output: {
    type: 'object',
    properties: {
      api: { type: 'string', label: 'API' },
      slug: { type: 'string', label: 'Slug' },
      total: { type: 'number', label: 'Plans found' },
      bestPage: { type: 'string', label: 'Best page' },
      sheetPage: { type: 'string', label: 'Sheet page' },
      plans: { type: 'array', label: 'Plans', items: PLAN_OUTPUT },
    },
  } satisfies InputJsonSchema,
};

export const SEARCH_PLANS = {
  description:
    "Searches every plan on Datacircle's sheet (https://datacircle.dev), or one API's, by provider or plan name, sorted by score, provider or price. Gives how many were found and up to limit of them. perThousand is a plan's price of 1,000 items in dollars, pay the plan's whole price in its currency.",
  input: {
    type: 'object',
    properties: {
      api: {
        type: 'string',
        label: 'API',
        description:
          "Only this API's plans: its name or slug, like email-finder. A provider's name goes in query, never here. Every API when left out",
      },
      query: {
        type: 'string',
        label: 'Provider or plan name',
        description: "Words that must all appear in the provider's or plan's name, like bright data",
      },
      sort: {
        type: 'string',
        enum: ['score', 'provider', 'price'],
        label: 'Sort by',
        description: 'score (best first, the default), provider (A to Z) or price ($ per 1,000, lowest first)',
      },
      limit: {
        type: 'integer',
        minimum: 1,
        maximum: 50,
        label: 'How many plans',
        description: 'How many plans to give, 1 to 50. 10 when left out',
      },
      offset: {
        type: 'integer',
        minimum: 0,
        label: 'Plans to skip',
        description: 'How many found plans to skip first. 0 when left out',
      },
    },
  } satisfies InputJsonSchema,
  output: {
    type: 'object',
    properties: {
      total: { type: 'number', label: 'Plans found' },
      offset: { type: 'number', label: 'Skipped' },
      sheetPage: { type: 'string', label: 'Sheet page' },
      plans: { type: 'array', label: 'Plans', items: PLAN_OUTPUT },
      note: { type: 'string', label: 'Note' },
    },
  } satisfies InputJsonSchema,
};

export const GET_PROVIDER = {
  description:
    "Gives each API one provider sells and its rank on each on Datacircle's benchmark (https://datacircle.dev), with its best plan there, its best rank first. A provider has no rank overall: each API ranks its own providers, 1 the best. total is how many APIs it sells, ranked on how many of them it has a rank.",
  input: {
    type: 'object',
    properties: {
      slug: {
        type: 'string',
        label: 'Provider',
        description: "The provider's slug, like bright-data, or its name, like Bright Data: the name is made a slug",
      },
    },
    required: ['slug'],
  } satisfies InputJsonSchema,
  output: {
    type: 'object',
    properties: {
      provider: { type: 'string', label: 'Provider' },
      slug: { type: 'string', label: 'Slug' },
      website: { type: 'string', label: 'Website' },
      note: { type: 'string', label: 'Note' },
      total: { type: 'number', label: 'APIs it sells' },
      ranked: { type: 'number', label: 'APIs it has a rank on' },
      apis: {
        type: 'array',
        label: 'APIs',
        items: {
          type: 'object',
          properties: {
            api: { type: 'string', label: 'API' },
            slug: { type: 'string', label: 'Slug' },
            rank: { type: 'number', label: 'Rank' },
            bestPage: { type: 'string', label: 'Best page' },
            plans: { type: 'number', label: 'Plans' },
          },
        },
      },
    },
  } satisfies InputJsonSchema,
};

/** An argument sent of the wrong kind. */
function invalid(message: string): DatacircleError {
  return new DatacircleError(message, 'DATACIRCLE_INVALID_ARGS');
}

/** The arguments as an object, whatever the caller sent. */
function argsOf(params: unknown): Answer {
  return typeof params === 'object' && params !== null && !Array.isArray(params) ? (params as Answer) : {};
}

function text(args: Answer, key: string): string | undefined {
  const value = args[key];
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'string') throw invalid(`${key} must be a string`);
  return value;
}

function count(args: Answer, key: string): number | undefined {
  const value = args[key];
  if (value === undefined || value === null || value === '') return undefined;
  const n = typeof value === 'string' ? Number(value) : value;
  if (typeof n !== 'number' || !Number.isFinite(n)) throw invalid(`${key} must be a number`);
  return Math.trunc(n);
}

/** A limit sent, within the API's bounds, or undefined for the API's default. */
const bounded = (n: number | undefined, high: number) => (n === undefined || !(n >= 1) ? undefined : Math.min(high, n));

export async function listApis(params: unknown): Promise<Answer> {
  const args = argsOf(params);
  const query = text(args, 'query');
  const apis = objects(await get<unknown>('/apis'));
  const words = (query ?? '').toLowerCase().replace(/-/g, ' ').split(/\s+/).filter(Boolean);
  const found = apis
    .map((api, order) => {
      const name = `${String(api.api ?? '')} ${String(api.slug ?? '').replace(/-/g, ' ')}`.toLowerCase();
      return { order, matched: words.filter((word) => name.includes(word)).length, api };
    })
    .filter(({ matched }) => matched > 0 || words.length === 0)
    // The most words matched first, the sheet's order within each.
    .sort((a, b) => b.matched - a.matched || a.order - b.order);
  const answer: Answer = {
    total: found.length,
    apis: found
      .slice(0, bounded(count(args, 'limit'), 200) ?? 20)
      .map(({ api }) => brief(api, ['api', 'slug', 'plans', 'providers', 'best', 'bestPage', 'sheetPage'])),
  };
  if (words.length > 0 && (found.length === 0 || found[0].matched < words.length)) {
    // A provider's name sent as an API's, like Bright Data, whose data matches many APIs: where its plans are.
    answer.note = `No API's name holds every word of ${JSON.stringify(query)}. ${FOR_PROVIDER}`;
  }
  return answer;
}

export async function bestPlans(params: unknown): Promise<Answer> {
  const args = argsOf(params);
  const api = slugify(text(args, 'slug') ?? '');
  if (api === '') {
    throw invalid(`slug: give an API's slug, like email-finder: ${TOOL_NAMES.listApis} gives every slug. ${FOR_PROVIDER}`);
  }
  try {
    const answer = await get(`/apis/${api}/best`, { limit: bounded(count(args, 'limit'), 50) });
    return { ...brief(answer, ['api', 'slug', 'total', 'sheetPage', 'bestPage']), plans: briefPlans(answer.plans) };
  } catch (error) {
    if (error instanceof DatacircleError && error.code === 'DATACIRCLE_NOT_FOUND') {
      // A provider's name sent as the API's slug: the API's words, and where a provider's plans are.
      throw new DatacircleError(
        `${error.message}. ${TOOL_NAMES.listApis} gives every API's slug. ${FOR_PROVIDER}`,
        error.code,
        error.status,
      );
    }
    throw error;
  }
}

export async function searchPlans(params: unknown): Promise<Answer> {
  const args = argsOf(params);
  const sort = text(args, 'sort');
  const limit = bounded(count(args, 'limit'), 50);
  const offset = count(args, 'offset');
  const search = (api: string, query: string) =>
    get('/plans', {
      api: api.trim(),
      query: query.trim(),
      sort: sort === '' ? undefined : sort,
      limit,
      offset: offset === undefined || !(offset > 0) ? undefined : offset,
    });
  const asked = text(args, 'api') ?? '';
  let api = asked;
  let query = text(args, 'query') ?? '';
  const notes: string[] = [];
  let answer: Answer;
  try {
    answer = await search(api, query);
  } catch (error) {
    if (
      !(
        error instanceof DatacircleError &&
        error.code === 'DATACIRCLE_INVALID_ARGS' &&
        error.message.includes('api must be') &&
        query.trim() === ''
      )
    ) {
      throw error;
    }
    // A provider's name sent as the API: the plans whose provider or plan name holds it.
    [api, query] = ['', api];
    answer = await search(api, query);
    notes.push(`No API is named ${JSON.stringify(asked)}: these are the plans whose provider or plan name holds it.`);
  }
  if (answer.total === 0 && query.includes('-')) {
    // A slug sent as a name, like bright-data, which no name holds: its words, like bright data. A name with a hyphen,
    // like A-Leads, is found as it is first.
    const words = query.replace(/-/g, ' ').split(/\s+/).filter(Boolean).join(' ');
    try {
      answer = await search(api, words);
      notes.push(
        `No provider's or plan's name holds ${JSON.stringify(query)}: these are the plans whose name holds ${JSON.stringify(words)}.`,
      );
    } catch {
      // The first answer stands.
    }
  }
  return {
    ...brief(answer, ['total', 'offset', 'sheetPage']),
    plans: briefPlans(answer.plans),
    ...(notes.length > 0 ? { note: notes.join(' ') } : {}),
  };
}

export async function getProvider(params: unknown): Promise<Answer> {
  const args = argsOf(params);
  const name = slugify(text(args, 'slug') ?? '');
  if (name === '') throw invalid("slug: give a provider's slug or name, like bright-data or Bright Data");
  let answer: Answer;
  try {
    answer = await get(`/providers/${name}`);
  } catch (error) {
    if (error instanceof DatacircleError && error.code === 'DATACIRCLE_NOT_FOUND') {
      throw new DatacircleError(
        `${error.message}. ${TOOL_NAMES.searchPlans} with its name as query gives its plans, each with its provider's name.`,
        error.code,
        error.status,
      );
    }
    throw error;
  }
  const apis = objects(answer.apis).map((entry) => {
    const plans = objects(entry.plans);
    const kept: Answer = { ...brief(entry, ['api', 'slug', 'rank', 'bestPage']), plans: plans.length };
    const top = bestPlan(plans);
    if (top) kept.best = brief(top, ['plan', 'score', 'perThousand', 'page']);
    return kept;
  });
  // Its best rank first, the APIs where it has none last, in the API's order.
  const rank = (api: Answer) => (typeof api.rank === 'number' ? api.rank : Infinity);
  apis.sort((a, b) => rank(a) - rank(b));
  const ranked = apis.filter((api) => typeof api.rank === 'number');
  // An agent asked where a provider ranks reads a count as a rank: the note says what the ranks are, before the list.
  const called = typeof answer.provider === 'string' ? answer.provider : name;
  const top = ranked[0] ? ` Its best rank is ${ranked[0].rank} on ${String(ranked[0].api)}.` : '';
  const note =
    `${called} has a rank on each API it sells, not one rank overall: rank 1 is the best on that API. ` +
    `${called} sells ${apis.length} APIs on Datacircle and has a rank on ${ranked.length} of them.${top}`;
  return { ...brief(answer, ['provider', 'slug', 'website']), note, total: apis.length, ranked: ranked.length, apis };
}

/** A provider's best plan on an API: its lowest rank, the first when none has a rank. */
function bestPlan(plans: Answer[]): Answer | undefined {
  const ranked = plans.filter((plan) => typeof plan.rank === 'number');
  if (ranked.length === 0) return plans[0];
  return ranked.reduce((top, plan) => ((plan.rank as number) < (top.rank as number) ? plan : top));
}
