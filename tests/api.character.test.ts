import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { action } from '~/routes/api.character';
import type { CharacterData } from '~/types/character';
import type { LevelUpChoices } from '~/utils/levelUpRules';
import { levelUpStart } from '~/utils/levelUpStart';
import { __resetSpellCache } from '~/utils/spellLookup.server';
import { findModelOption } from '~/utils/models';
import { sampleCharacter, withoutClasses } from './fixtures/sampleCharacter';
import { fireBolt, fireball } from './fixtures/srdSpells';
import { clarification, levelUpChange, rangerDraft, wizardDraft } from './fixtures/drafts';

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

// ── One call per request ───────────────────────────────────────────────────────

/** Answers OpenRouter with `reply` and dnd5e-api from the SRD fixtures. */
function stubServices(reply: unknown) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = String(input);
    if (url.includes('openrouter.ai')) {
      return Response.json({
        model: 'z-ai/glm-5.3:free',
        choices: [
          { message: { content: typeof reply === 'string' ? reply : JSON.stringify(reply) } },
        ],
        usage: { prompt_tokens: 1, completion_tokens: 1 },
      });
    }
    const index = url.split('/api/2014/spells/')[1];
    const body = index && SRD[index];
    return body ? Response.json(body) : new Response('Not found', { status: 404 });
  });
}

const SRD: Record<string, unknown> = { 'fire-bolt': fireBolt, fireball };

const openRouterCalls = (spy: ReturnType<typeof stubServices>) =>
  spy.mock.calls.filter(([url]) => String(url).includes('openrouter.ai'));

const sentBody = (spy: ReturnType<typeof stubServices>) =>
  JSON.parse(String((openRouterCalls(spy)[0][1] as RequestInit).body));

async function postAndRead(form: FormData) {
  const response = await postForm(form);
  const json = await response.json();
  return { response, json, content: JSON.parse(json.choices[0].message.content) };
}

function quietLogs() {
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
}

describe('POST /api/character: new character', () => {
  beforeEach(() => {
    __resetSpellCache();
    vi.stubEnv('OPENROUTER_API_KEY', 'sk-server');
    quietLogs();
  });

  it('makes one model call with no tools, low reasoning and JSON mode', async () => {
    const spy = stubServices(rangerDraft);
    const form = new FormData();
    form.set('prompt', 'level 5 half-elf ranger who hunts undead');

    const { response, json, content } = await postAndRead(form);

    expect(response.status).toBe(200);
    expect(openRouterCalls(spy)).toHaveLength(1);
    const body = sentBody(spy);
    expect(body).not.toHaveProperty('tools');
    expect(body.reasoning).toEqual({ effort: 'low' });
    expect(body.response_format).toEqual({ type: 'json_object' });
    expect(body.max_tokens).toBe(8192);
    expect(body.messages[0].role).toBe('system');
    expect(body.messages[1]).toEqual({
      role: 'user',
      content: 'level 5 half-elf ranger who hunts undead',
    });

    expect(json.modelCalls).toBe(1);
    expect(content.dexterityMod).toBe('+3');
    expect(content.proficiencyBonus).toBe('+3');
    expect(content.skills.stealth).toEqual({ proficient: true, value: '+6' });
    expect(content.initiative).toBe('+3');
    expect(content.spellSaveDC).toBe('13');
  });

  it('does not ask the paid model for reasoning', async () => {
    const spy = stubServices(rangerDraft);
    const form = new FormData();
    form.set('prompt', 'a ranger');
    form.set('model', 'sonnet-5.6');

    await postAndRead(form);

    const body = sentBody(spy);
    expect(body.models).toEqual(findModelOption('sonnet-5.6')?.openRouterModels);
    expect(body).not.toHaveProperty('reasoning');
    expect(body.response_format).toEqual({ type: 'json_object' });
  });

  it('fills spell details from the SRD and still calls the model once', async () => {
    const spy = stubServices(wizardDraft);
    const form = new FormData();
    form.set('prompt', 'level 5 wizard');

    const { content } = await postAndRead(form);

    const fireballSpell = content.spells.find((s: { name: string }) => s.name === 'Fireball');
    expect(fireballSpell.description).toContain('bright streak');
    expect(fireballSpell.saveDC).toBe('DEX 14');
    expect(content.cantrips[0].damage).toBe('2d10 fire');
    expect(openRouterCalls(spy)).toHaveLength(1);
  });

  it('asks for a play style in the same call and returns it', async () => {
    const spy = stubServices(rangerDraft);
    const form = new FormData();
    form.set('prompt', 'a ranger');

    const { content } = await postAndRead(form);

    expect(content.playStyle).toBe(rangerDraft.playStyle);
    expect(sentBody(spy).messages[0].content).toContain('"playStyle"');
    expect(openRouterCalls(spy)).toHaveLength(1);
  });

  it('still answers 200 when the reply has no play style', async () => {
    stubServices({ ...rangerDraft, playStyle: undefined });
    const form = new FormData();
    form.set('prompt', 'a ranger');
    const { response, content } = await postAndRead(form);
    expect(response.status).toBe(200);
    expect(content).not.toHaveProperty('playStyle');
  });

  it('accepts a reply wrapped in a code fence', async () => {
    stubServices('Here you go:\n```json\n' + JSON.stringify(rangerDraft) + '\n```');
    const form = new FormData();
    form.set('prompt', 'a ranger');
    const { response, content } = await postAndRead(form);
    expect(response.status).toBe(200);
    expect(content.characterName).toBe('Mira Ashvale');
  });

  it('answers 500 when the reply is not JSON', async () => {
    stubServices('Sorry, I cannot help with that.');
    const form = new FormData();
    form.set('prompt', 'a ranger');
    const response = await postForm(form);
    expect(response.status).toBe(500);
    expect((await response.json()).details).toContain('Failed to parse character data');
  });

  it('answers 401 when OpenRouter rejects the key', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}', { status: 401 }));
    const form = new FormData();
    form.set('prompt', 'a ranger');
    const response = await postForm(form);
    expect(response.status).toBe(401);
    expect((await response.json()).error).toBe('Invalid or expired API key');
  });
});

describe('POST /api/character: level-up', () => {
  beforeEach(() => {
    __resetSpellCache();
    vi.stubEnv('OPENROUTER_API_KEY', 'sk-server');
    quietLogs();
  });

  const withClass = (name: string, level: number, subclass = 'Chosen'): CharacterData => ({
    ...sampleCharacter,
    classes: [{ name, subclass, level }],
  });

  /** A level-up request. Without `choices`, the sample Ranger 3 takes a level of Rogue. */
  const levelUpForm = (
    choices: Partial<LevelUpChoices> = { target: { newClass: 'Rogue' } },
    character: CharacterData = sampleCharacter,
    answers?: unknown,
  ) => {
    const form = new FormData();
    form.set('existingCharacter', JSON.stringify(character));
    form.set('choices', JSON.stringify({ ...levelUpStart(character).choices, ...choices }));
    if (answers) form.set('answers', JSON.stringify(answers));
    return form;
  };
  const feat = (name: string | null) => ({
    kind: 'feat' as const,
    feat: { name, increase: null, epicBoon: false },
  });
  const nothing = { type: 'levelUp', set: {} };

  it('applies the choices and merges the rest of the reply', async () => {
    const spy = stubServices(levelUpChange);

    const { content } = await postAndRead(levelUpForm());

    expect(openRouterCalls(spy)).toHaveLength(1);
    expect(sentBody(spy)).not.toHaveProperty('tools');
    expect(content.classes).toEqual([
      { name: 'Ranger', subclass: 'Hunter', level: 3, description: '' },
      { name: 'Rogue', subclass: '', level: 1 },
    ]);
    expect(content.features.map((f: { name: string }) => f.name)).toEqual([
      'Favored Enemy',
      'Sneak Attack',
    ]);
    expect(content.characterName).toBe(sampleCharacter.characterName);
    expect(content.equipment).toBe(sampleCharacter.equipment);
    expect(content.personalityTraits).toBe(sampleCharacter.personalityTraits);
    expect(content.hitPointMaximum).toBe('35'); // 28 + 5 + CON 2, not the reply's 99
    expect(content.currentHitPoints).toBe('35');
    expect(content.hitDice).toBe('3d10 + 1d8');
    expect(content.dexterity).toBe('16');
    expect(content.rulesEdition).toBe('2024');
    expect(content.proficiencyBonus).toBe('+2');
    expect(content.skills.stealth.value).toBe('+7'); // DEX +3, PB +2, expertise +2
  });

  it('asks for a new play style and returns it', async () => {
    const spy = stubServices(levelUpChange);
    const { content } = await postAndRead(levelUpForm());
    expect(content.playStyle).toBe(levelUpChange.playStyle);
    expect(sentBody(spy).messages[0].content).toContain('"playStyle"');
  });

  it('levels up a character saved in the old single-class format', async () => {
    stubServices(levelUpChange);
    const old = { ...withoutClasses(), class: 'Ranger', subclass: 'Hunter', level: '3' };
    const { response, content } = await postAndRead(
      levelUpForm({ target: { newClass: 'Rogue' } }, old),
    );

    expect(response.status).toBe(200);
    expect(content.classes).toMatchObject([
      { name: 'Ranger', level: 3 },
      { name: 'Rogue', level: 1 },
    ]);
    expect(content.characterName).toBe(sampleCharacter.characterName);
  });

  it('tells the AI the edition, the applied character, the answers and the notes', async () => {
    const spy = stubServices(nothing);
    const question = { kind: 'spells', question: 'Which spells?', answer: ['Shield', 'My Spell'] };
    const choices = {
      edition: '2014' as const,
      notes: 'She fears fire.',
      advancement: feat('Alert'),
    };
    await postAndRead(levelUpForm(choices, sampleCharacter, [question]));

    const [system, user] = sentBody(spy).messages;
    expect(sentBody(spy).messages).toHaveLength(2);
    expect(system.content).toContain('Follow the 2014 rules');
    expect(user.content).toContain('New class level: Ranger 4');
    expect(user.content).toContain('"hitPointMaximum":"36"');
    expect(user.content).toContain('Chosen feats to describe: Alert');
    expect(user.content).toContain('Answer: Shield, My Spell');
    expect(user.content).toContain('She fears fire.');
    expect(user.content).not.toContain('"subclass": the');
  });

  it('limits spells by class level, not total level', async () => {
    const spy = stubServices(nothing);
    const target = { newClass: 'Wizard' };
    await postAndRead(levelUpForm({ target, requirementsWaived: true }, withClass('Fighter', 4)));
    const system = sentBody(spy).messages[0].content;
    expect(system).toContain('never by total level');
    expect(system).not.toContain('TOTAL character level');
  });

  it.each([
    ['missing', undefined, 'out of date'],
    ['not JSON', '{', 'out of date'],
    ['incomplete', '{}', 'Choose which class'],
    [
      'not allowed',
      JSON.stringify({ target: { newClass: 'Wizard' }, hp: { method: 'average' } }),
      'DM has to allow',
    ],
  ])('answers 400 without calling the AI when the choices are %s', async (_case, value, text) => {
    const spy = stubServices(nothing);
    const form = levelUpForm();
    form.delete('choices');
    if (value) form.set('choices', value);
    const response = await postForm(form);
    expect(response.status).toBe(400);
    expect((await response.json()).details).toContain(text);
    expect(spy).not.toHaveBeenCalled();
  });

  it('passes a clarification through', async () => {
    stubServices(clarification);
    const { content } = await postAndRead(levelUpForm());
    expect(content).toEqual(clarification);
  });

  it.each([
    [{ question: 'Pick two cantrips', options: ['Light', 7, 'Light', ' '] }, 'spells', ['Light']],
    [{ question: 'Pick a style', kind: 'style' }, 'other', []],
    [{ kind: 'feat' }, 'other', []], // No feat was requested.
  ])('tidies the question %j', async (reply, kind, options) => {
    stubServices({ type: 'clarification', ...reply });
    const { content } = await postAndRead(levelUpForm());
    expect(content).toMatchObject({ kind, options });
    expect(content.question).toBeTruthy();
  });

  it('asks for the subclass itself when the AI does not', async () => {
    const fighter = withClass('Fighter', 2, '');
    const spy = stubServices(nothing);
    const { content } = await postAndRead(levelUpForm({}, fighter));
    expect(content).toMatchObject({ type: 'clarification', kind: 'subclass', options: [] });
    expect(openRouterCalls(spy)).toHaveLength(1);

    const answers = [{ kind: 'subclass', question: 'Which?', answer: ['Champion'] }];
    const { content: done } = await postAndRead(levelUpForm({}, fighter, answers));
    expect(done.classes).toEqual([{ name: 'Fighter', subclass: 'Champion', level: 3 }]);
  });

  it('asks for each requested feat itself, then applies its increase', async () => {
    stubServices(nothing);
    const choices = { advancement: feat(null), houseRules: true, dmBonus: feat(null) };
    const first = {
      kind: 'feat',
      question: 'Which?',
      answer: ['Resilient'],
      increase: { ability: 'constitution', amount: 1 },
    };
    const second = { kind: 'feat', question: 'Which?', answer: ['Lucky'] };
    const ask = (answers: unknown[]) => postAndRead(levelUpForm(choices, sampleCharacter, answers));

    expect((await ask([])).content.kind).toBe('feat');
    expect((await ask([first])).content.kind).toBe('feat');
    const { content } = await ask([first, second]);
    expect(content.constitution).toBe('15');
    expect(content.features.map((f: { name: string }) => f.name)).toEqual([
      'Favored Enemy',
      'Resilient',
      'Lucky',
    ]);
  });

  it('rejects an answer whose increase breaks the rules', async () => {
    const spy = stubServices(nothing);
    const answers = [
      { kind: 'feat', answer: ['X'], increase: { ability: 'dexterity', amount: 9 } },
    ];
    const response = await postForm(
      levelUpForm({ advancement: feat(null) }, sampleCharacter, answers),
    );
    expect(response.status).toBe(400);
    expect(spy).not.toHaveBeenCalled();
  });

  it('adds hit points for Draconic Resilience that the AI adds', async () => {
    stubServices({ add: { features: [{ name: 'Draconic Resilience', description: 'Scales.' }] } });
    const answers = [{ kind: 'subclass', answer: ['Draconic Sorcery'] }];
    const { content } = await postAndRead(levelUpForm({}, withClass('Sorcerer', 2, ''), answers));
    expect(content.hitPointMaximum).toBe(String(28 + 4 + 2 + 3));
  });

  it('answers 500 when a level-up reply is a full character instead of a change set', async () => {
    stubServices(rangerDraft);
    const response = await postForm(levelUpForm());
    expect(response.status).toBe(500);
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
