import { afterEach, describe, expect, it, vi } from 'vitest';
import { action } from '~/routes/api.character';
import { findModelOption } from '~/utils/models';

const missingKey = {
  error: 'Missing API key',
  details: 'Enter your OpenRouter API key to generate a character.',
};

async function postForm(form: FormData): Promise<Response> {
  const request = new Request('http://localhost/api/character', { method: 'POST', body: form });
  return (await action({ request, params: {}, context: {} } as never)) as Response;
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('POST /api/character without a key', () => {
  it.each([
    ['no apiKey field', undefined],
    ['a blank apiKey', '   '],
  ])('answers 400 with %s, and never calls OpenRouter', async (_case, apiKey) => {
    vi.stubEnv('OPENROUTER_API_KEY', '');
    // Stubbed so that even a broken check could never reach the real OpenRouter.
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response('{}', { status: 500 }));
    vi.spyOn(console, 'log').mockImplementation(() => {});
    const form = new FormData();
    form.set('prompt', 'A level 3 ranger');
    if (apiKey !== undefined) form.set('apiKey', apiKey);

    const response = await postForm(form);

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual(missingKey);
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

describe('POST /api/character with a server key', () => {
  it.each([
    ['uses the server key when the player gives none', undefined, 'sk-server'],
    ['prefers the player key over the server key', 'sk-player', 'sk-player'],
  ])('%s', async (_case, playerKey, expectedKey) => {
    vi.stubEnv('OPENROUTER_API_KEY', 'sk-server');
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response('{}', { status: 500 }));
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const form = new FormData();
    form.set('prompt', 'A level 3 ranger');
    if (playerKey !== undefined) form.set('apiKey', playerKey);

    await postForm(form).catch(() => undefined);

    expect(fetchSpy).toHaveBeenCalled();
    const init = fetchSpy.mock.calls[0][1] as RequestInit;
    expect((init.headers as Record<string, string>).Authorization).toBe(`Bearer ${expectedKey}`);
  });
});

/** Sends a request through the route with OpenRouter stubbed to answer `status`. */
async function postWithOpenRouterStatus(
  status: number,
  fields: Record<string, string>,
): Promise<{ response: Response; fetchSpy: ReturnType<typeof vi.spyOn> }> {
  vi.stubEnv('OPENROUTER_API_KEY', 'sk-server');
  const fetchSpy = vi
    .spyOn(globalThis, 'fetch')
    .mockResolvedValue(new Response('{"error":{"message":"stub"}}', { status }));
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const form = new FormData();
  form.set('prompt', 'A level 3 ranger');
  for (const [name, value] of Object.entries(fields)) form.set(name, value);
  const response = await postForm(form);
  return { response, fetchSpy };
}

function sentModels(fetchSpy: ReturnType<typeof vi.spyOn>): unknown {
  const init = fetchSpy.mock.calls[0][1] as RequestInit;
  return (JSON.parse(init.body as string) as { models: unknown }).models;
}

describe('POST /api/character model choice', () => {
  const freeModels = findModelOption('free')?.openRouterModels;
  const sonnetModels = findModelOption('sonnet-5.6')?.openRouterModels;

  it.each([
    ['uses the free models when no model is sent', {}, freeModels],
    ['treats a blank model as the free models', { model: '  ' }, freeModels],
    ['uses Sonnet 5.6 when it is chosen', { model: 'sonnet-5.6' }, sonnetModels],
  ])('%s', async (_case, fields, expected) => {
    const { fetchSpy } = await postWithOpenRouterStatus(500, fields);

    expect(fetchSpy).toHaveBeenCalled();
    expect(sentModels(fetchSpy)).toEqual(expected);
  });

  it('answers 400 for a model that is not on the list, and never calls OpenRouter', async () => {
    const { response, fetchSpy } = await postWithOpenRouterStatus(500, { model: 'gpt-x' });

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: 'Unknown model',
      details: 'Choose a model from the list and try again.',
    });
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

describe('POST /api/character OpenRouter errors', () => {
  it('tells a player whose own key is out of credit to add credit', async () => {
    const { response } = await postWithOpenRouterStatus(402, { apiKey: 'sk-player' });

    expect(response.status).toBe(402);
    expect(await response.json()).toEqual({
      error: 'Out of credit',
      details:
        'Your OpenRouter account is out of credit. Add credit at openrouter.ai/settings/credits, or switch to Free models.',
    });
  });

  it('tells a player on the shared key that the shared credit has run out', async () => {
    const { response } = await postWithOpenRouterStatus(402, { model: 'sonnet-5.6' });

    expect(response.status).toBe(402);
    expect(await response.json()).toEqual({
      error: 'Out of credit',
      details:
        'The shared credit has run out. Switch to Free models, or enter your own OpenRouter API key.',
    });
  });

  it.each([404, 502, 503])(
    'answers 503 Model unavailable when OpenRouter answers %i for a paid model',
    async (status) => {
      const { response } = await postWithOpenRouterStatus(status, { model: 'sonnet-5.6' });

      expect(response.status).toBe(503);
      expect(await response.json()).toEqual({
        error: 'Model unavailable',
        details:
          'Claude Sonnet 5.6 is unavailable right now. Switch to Free models or try again later.',
      });
    },
  );

  it('keeps the generic 500 when the free models are unavailable', async () => {
    const { response } = await postWithOpenRouterStatus(503, {});

    expect(response.status).toBe(500);
    expect((await response.json()).error).toBe('Failed to generate character');
  });

  it('keeps answering 401 for a rejected key', async () => {
    const { response } = await postWithOpenRouterStatus(401, { model: 'sonnet-5.6' });

    expect(response.status).toBe(401);
    expect((await response.json()).error).toBe('Invalid or expired API key');
  });
});
