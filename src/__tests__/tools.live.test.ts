// Each function's run on the live API, as Twenty's runtime calls its handler.
import { DatacircleError } from 'src/datacircle/client';
import { bestPlans, getProvider, listApis, searchPlans } from 'src/datacircle/tools';
import { describe, expect, it } from 'vitest';

describe('on api.datacircle.dev', () => {
  it('lists the APIs', async () => {
    const answer = await listApis({ query: 'email finder', limit: 3 });
    expect((answer.apis as unknown[]).length).toBeGreaterThan(0);
    expect(answer.apis).toContainEqual(expect.objectContaining({ slug: 'email-finder' }));
  });

  it('gives who is best for an API', async () => {
    const answer = await bestPlans({ slug: 'email-finder', limit: '2' });
    const plans = answer.plans as { rank: number; provider: string }[];
    expect(plans).toHaveLength(2);
    expect(plans[0].rank).toBe(1);
  });

  it('searches the plans', async () => {
    const answer = await searchPlans({ query: 'bright data', sort: 'price', limit: 2, api: null });
    expect(answer.total).toBeGreaterThan(0);
    expect((answer.plans as { provider: string }[])[0].provider).toMatch(/bright data/i);
  });

  it('gives one provider on every API', async () => {
    const answer = await getProvider({ slug: 'Bright Data' });
    expect(answer.slug).toBe('bright-data');
    expect(answer.total).toBeGreaterThan(0);
  });

  it('fails in the API words on an unknown slug', async () => {
    await expect(bestPlans({ slug: 'no-such-api-at-all' })).rejects.toThrow(DatacircleError);
    await expect(bestPlans({ slug: 'no-such-api-at-all' })).rejects.toThrow(/app_datacircle_list_apis/);
  });
});
