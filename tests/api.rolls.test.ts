import { beforeEach, describe, expect, it, vi } from 'vitest';

type RollsRoute = typeof import('~/routes/api.rolls');

const URL_BASE = 'http://localhost/api/rolls';
const routeArgs = { params: {}, context: {} };

let route: RollsRoute;

// The roll list lives in a module variable, so load a fresh copy for each test.
beforeEach(async () => {
  vi.resetModules();
  route = await import('~/routes/api.rolls');
});

async function post(body: string): Promise<Response> {
  const request = new Request(URL_BASE, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
  });
  return (await route.action({ request, ...routeArgs } as never)) as Response;
}

async function getRolls(query = ''): Promise<unknown[]> {
  const request = new Request(`${URL_BASE}${query}`);
  const response = (await route.loader({ request, ...routeArgs } as never)) as Response;
  const data = (await response.json()) as { rolls: unknown[] };
  return data.rolls;
}

const validRoll = {
  id: 'roll-1',
  timestamp: '2026-12-25T10:00:00.000Z',
  total: 9,
  name: '2d6+3',
};

describe('POST /api/rolls', () => {
  it('stores a valid roll and defaults characterName to "Unknown"', async () => {
    const response = await post(JSON.stringify(validRoll));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ success: true });
    expect(await getRolls()).toEqual([{ ...validRoll, characterName: 'Unknown' }]);
  });

  it('keeps a given characterName', async () => {
    await post(JSON.stringify({ ...validRoll, characterName: 'Smoke Test' }));

    expect(await getRolls()).toEqual([{ ...validRoll, characterName: 'Smoke Test' }]);
  });

  it('passes on that a roll was a natural 20', async () => {
    await post(JSON.stringify({ ...validRoll, natural: 20 }));

    expect(await getRolls()).toEqual([{ ...validRoll, natural: 20, characterName: 'Unknown' }]);
  });

  it.each([
    ['id', { timestamp: validRoll.timestamp, total: 9 }],
    ['timestamp', { id: 'roll-1', total: 9 }],
    ['total', { id: 'roll-1', timestamp: validRoll.timestamp }],
  ])('answers 400 and stores nothing when %s is missing', async (_field, roll) => {
    const response = await post(JSON.stringify(roll));

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: 'Invalid roll data' });
    expect(await getRolls()).toEqual([]);
  });

  it('accepts a total of 0', async () => {
    const response = await post(JSON.stringify({ ...validRoll, total: 0 }));

    expect(response.status).toBe(200);
  });

  it.each([['nope'], ['{"id":'], ['']])(
    'answers 400 when the body %j is not valid JSON',
    async (body) => {
      const response = await post(body);

      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ error: 'Invalid roll data' });
      expect(await getRolls()).toEqual([]);
    },
  );

  it.each([['null'], ['[]'], ['5'], ['"roll"']])(
    'answers 400 when the body %s is not an object',
    async (body) => {
      const response = await post(body);

      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ error: 'Invalid roll data' });
    },
  );
});

describe('GET /api/rolls', () => {
  it('returns newest first, and only rolls after ?since=', async () => {
    const older = { ...validRoll, id: 'old', timestamp: '2026-12-25T10:00:00.000Z' };
    const newer = { ...validRoll, id: 'new', timestamp: '2026-12-25T10:05:00.000Z' };
    await post(JSON.stringify(older));
    await post(JSON.stringify(newer));

    const all = (await getRolls()) as Array<{ id: string }>;
    expect(all.map((r) => r.id)).toEqual(['new', 'old']);

    const since = (await getRolls('?since=2026-12-25T10:01:00.000Z')) as Array<{ id: string }>;
    expect(since.map((r) => r.id)).toEqual(['new']);
  });
});
