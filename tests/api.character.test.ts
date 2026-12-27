import { afterEach, describe, expect, it, vi } from 'vitest';
import { action } from '~/routes/api.character';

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
