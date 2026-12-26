import { describe, expect, it, vi } from 'vitest';
import { action } from '~/routes/api.character';

const missingKey = {
  error: 'Missing API key',
  details: 'Enter your OpenRouter API key to generate a character.',
};

async function postForm(form: FormData): Promise<Response> {
  const request = new Request('http://localhost/api/character', { method: 'POST', body: form });
  return (await action({ request, params: {}, context: {} } as never)) as Response;
}

describe('POST /api/character without a key', () => {
  it.each([
    ['no apiKey field', undefined],
    ['a blank apiKey', '   '],
  ])('answers 400 with %s, and never calls OpenRouter', async (_case, apiKey) => {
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
