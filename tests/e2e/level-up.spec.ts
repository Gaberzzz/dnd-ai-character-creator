import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import type { CharacterData, Feature } from '~/types/character';
import { deriveStats } from '~/utils/characterDerive';
import {
  applyChoices,
  finishLevelUp,
  resolveChoices,
  type Answer,
  type LevelUpChoices,
} from '~/utils/levelUpRules';
import { sampleCharacter } from '../fixtures/sampleCharacter';
import {
  expectNoOverflow,
  fillKey,
  goTo,
  importCharacter,
  openSheet,
  PHONE,
  reply,
  smallControls,
} from './helpers';

test.use({ viewport: PHONE, hasTouch: true });

const hero = (classes: [string, number, string?][], extra: Partial<CharacterData> = {}) =>
  // Derived first, so that only the level-up changes numbers.
  deriveStats<CharacterData>({
    ...sampleCharacter,
    hitPointMaximum: '44',
    currentHitPoints: '44',
    classes: classes.map(([name, level, subclass = 'Chosen']) => ({ name, level, subclass })),
    ...extra,
  });

interface Posted {
  choices: LevelUpChoices;
  answers: Answer[];
  existingCharacter: CharacterData;
}

/** The posted form fields that hold JSON. */
function fields(body: string): Posted {
  const read = (name: string) =>
    JSON.parse(body.split(`name="${name}"\r\n\r\n`)[1].split('\r\n------')[0]);
  return {
    choices: read('choices'),
    answers: read('answers'),
    existingCharacter: read('existingCharacter'),
  };
}

type Question = { kind: string; question: string; options?: string[]; context?: string };

/**
 * Stands in for the server: asks the questions in turn, then finishes with the app's own rules
 * and the features given. 'fail' answers with an error. Returns what was posted.
 */
async function serve(page: Page, steps: (Question | 'fail')[] = [], features: Feature[] = []) {
  const posted: Posted[] = [];
  const queue = [...steps];
  await page.route('**/api/character', async (route) => {
    const sent = fields(route.request().postDataBuffer()!.toString());
    posted.push(sent);
    const step = queue.shift();
    if (step === 'fail') {
      return route.fulfill({ status: 500, json: { details: 'The AI is asleep.' } });
    }
    if (step) return route.fulfill(reply({ type: 'clarification', options: [], ...step }));
    const resolved = resolveChoices(sent.existingCharacter, sent.choices, sent.answers);
    const applied = applyChoices(sent.existingCharacter, resolved);
    const merged = { ...applied, features: [...applied.features, ...features] };
    return route.fulfill(
      reply(deriveStats(finishLevelUp(sent.existingCharacter, resolved, merged))),
    );
  });
  return posted;
}

async function startLevelUp(page: Page) {
  await page.getByRole('button', { name: 'Menu' }).tap();
  await page.getByRole('button', { name: 'Level Up' }).tap();
  await fillKey(page);
}

async function openForm(page: Page, character: CharacterData) {
  await openSheet(page, character);
  await startLevelUp(page);
}

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name });
const next = (page: Page) => button(page, 'Continue').tap();
const review = (page: Page) => page.getByRole('heading', { name: 'Review your level-up' });
const apply = (page: Page) => button(page, 'Apply level-up').tap();

const storedCharacter = (page: Page) =>
  page.evaluate(
    () => JSON.parse(localStorage.getItem('dnd-creator:last-character')!).character,
  ) as Promise<CharacterData>;

test('levels one class of two, on a rolled number', async ({ page }) => {
  const posted = await serve(page);
  await openForm(page, hero([['Fighter', 4], ['Rogue', 1, '']])); // prettier-ignore

  await next(page);
  await expect(page.getByText('Choose which class gains the level.')).toBeVisible();
  await expect(page.getByLabel('Fighter 4 → 5')).toBeFocused();
  expect(posted).toHaveLength(0);

  await page.getByLabel('Rogue 1 → 2').check();
  await expect(page.getByText('Maximum hit points: 44 → 51')).toBeVisible();
  await page.getByLabel('Rolled').check();
  await page.getByLabel('Your roll on a d8').fill('3');
  await expect(page.getByText('Maximum hit points: 44 → 49')).toBeVisible();
  await next(page);

  await expect(review(page)).toBeVisible();
  expect(posted[0].choices).toMatchObject({
    target: { index: 1 },
    hp: { method: 'roll', roll: 3 },
    edition: '2024',
  });
  await apply(page);
  await expect(page.getByText(/Rogue 2/).first()).toBeVisible();
  expect(await storedCharacter(page)).toMatchObject({
    hitPointMaximum: '49',
    hitDice: '4d10 + 2d8',
  });
});

test('adding a class needs its requirements, or the DM', async ({ page }) => {
  const posted = await serve(page);
  await openForm(page, hero([['Fighter', 4]]));
  await page.getByLabel('Add a new class').check();
  await page.getByLabel('New class', { exact: true }).selectOption('Wizard');
  await expect(page.getByText(/Wizard needs Intelligence 13/)).toBeVisible();
  await next(page);
  await expect(page.getByText('Your DM has to allow this.')).toBeVisible();
  expect(posted).toHaveLength(0);
  await page.getByLabel('My DM allows this').check();
  await next(page);
  await expect(review(page)).toBeVisible();
  expect(posted[0].choices.target).toEqual({ newClass: 'Wizard' });
});

test('a failed request keeps the form, and Cancel leaves the character alone', async ({ page }) => {
  await serve(page, ['fail']);
  const character = hero([['Fighter', 4]]);
  await openForm(page, character);
  await page.getByLabel('Notes for the AI (optional)').fill('A gift from the forge.');
  await next(page);
  await expect(page.getByText(/The AI is asleep/)).toBeVisible();
  await expect(page.getByLabel('Notes for the AI (optional)')).toHaveValue(
    'A gift from the forge.',
  );
  await next(page);
  await expect(review(page)).toBeVisible();
  await button(page, 'Cancel level up').tap();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(character.characterName);
  expect(await storedCharacter(page)).toEqual(character);
});

test('Cancel stops a running request, and its late reply is ignored', async ({ page }) => {
  let finish = () => {};
  const finished = new Promise<void>((resolve) => (finish = resolve));
  const character = hero([['Fighter', 4]]);
  await openForm(page, character);
  await page.route('**/api/character', async (route) => {
    await finished;
    await route.fulfill(reply({ ...character, characterName: 'Too Late' })).catch(() => {});
  });
  await next(page);
  await expect(page.getByText('Working on your level-up...')).toBeVisible();
  await button(page, 'Cancel level up').tap();
  finish();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(character.characterName);
  await expect(page.getByText('Too Late')).toHaveCount(0);
  expect(await storedCharacter(page)).toEqual(character);
});

test('an ability score improvement, counted in the hit points', async ({ page }) => {
  const posted = await serve(page);
  await openForm(page, hero([['Fighter', 5]], { constitution: '15' }));
  await next(page);
  await expect(page.getByText('Choose an ability score improvement or a feat.')).toBeVisible();
  await expect(page.getByLabel('Ability scores', { exact: true })).toBeFocused();

  await page.getByLabel('Ability scores', { exact: true }).check();
  await page.getByLabel('+1 to two scores').check();
  await button(page, /^Constitution/).tap();
  await button(page, /^Strength/).tap();
  await expect(page.getByText('Maximum hit points: 44 → 58')).toBeVisible();
  await next(page);
  await expect(review(page)).toBeVisible();
  expect(posted[0].choices.advancement).toEqual({
    kind: 'asi',
    asi: { constitution: 1, strength: 1 },
  });
});

test('a typed feat that raises a score', async ({ page }) => {
  const posted = await serve(page);
  await openForm(page, hero([['Fighter', 3]]));
  await page.getByLabel('Feat', { exact: true }).check();
  await page.getByLabel('Feat name').fill('Athlete');
  await page.getByLabel('This feat raises an ability score').check();
  await page.getByLabel('Ability raised by the feat').selectOption('dexterity');
  await next(page);
  await expect(page.getByLabel('Features and feats').getByText('Athlete')).toBeVisible();
  expect(posted[0].choices.advancement).toEqual({
    kind: 'feat',
    feat: { name: 'Athlete', increase: { ability: 'dexterity', amount: 1 }, epicBoon: false },
  });
});

test('several spells and a typed one go as one answer', async ({ page }) => {
  const posted = await serve(page, [
    { kind: 'spells', question: 'Choose 3 spells', options: ['Shield', 'Sleep', 'Fly'] },
    'fail',
  ]);
  await openForm(page, hero([['Wizard', 4]]));
  await next(page);
  await expect(page.getByRole('heading', { name: 'Choose 3 spells' })).toBeFocused();
  await expect(button(page, 'Submit')).toBeDisabled();
  await button(page, 'Shield').tap();
  await button(page, 'Fly').tap();
  await page.getByLabel('Your answer').fill('Silvery Barbs, ');
  await button(page, 'Submit').tap();

  // The failed answer is still there to send again.
  await expect(page.getByText(/The AI is asleep/)).toBeVisible();
  await expect(button(page, 'Shield')).toHaveAttribute('aria-pressed', 'true');
  await button(page, 'Submit').tap();
  await expect(review(page)).toBeVisible();
  expect(posted[2].answers).toEqual([
    { kind: 'spells', question: 'Choose 3 spells', answer: ['Shield', 'Fly', 'Silvery Barbs'] },
  ]);
});

test('a typed subclass, and Back clears the answers', async ({ page }) => {
  const ask = { kind: 'subclass', question: 'Which archetype?', options: ['Champion'] };
  const posted = await serve(page, [ask, { kind: 'other', question: 'Which style?' }, ask]);
  await openForm(page, hero([['Fighter', 2, '']]));
  await next(page);
  await page.getByLabel('Your answer').fill('Echo Knight');
  await button(page, 'Submit').tap();
  await expect(page.getByRole('heading', { name: 'Which style?' })).toBeVisible();
  expect(posted[1].answers).toEqual([
    { kind: 'subclass', question: 'Which archetype?', answer: ['Echo Knight'] },
  ]);
  await button(page, 'Back to choices').tap();
  await next(page);
  await expect(page.getByRole('heading', { name: 'Which archetype?' })).toBeVisible();
  expect(posted[2].answers).toEqual([]);
  await button(page, 'Champion').tap();
  await expect(page.getByLabel('Class and level').getByText('Champion')).toBeVisible();
});

test('house rules: both, and a bonus feat, with suggestions asked in turn', async ({ page }) => {
  const ask = (question: string) => ({
    kind: 'feat',
    question,
    options: ['Resilient', 'Lucky', 'Alert'],
  });
  const posted = await serve(page, [ask('First feat?'), ask('Second feat?')]);
  await openForm(page, hero([['Fighter', 3]], { constitution: '15' }));
  await page.getByLabel('Use DM house rules').check();
  await page.getByLabel('Both ASI and feat').check();
  await button(page, /^Strength/).tap();
  await page.getByLabel('Suggest some for me').check();
  await page.getByLabel('Bonus feat').check();
  await page.getByLabel('Suggest some for me').last().check();
  await next(page);

  await expect(page.getByRole('heading', { name: 'First feat?' })).toBeVisible();
  await button(page, 'Resilient').tap();
  await page.getByLabel('This feat raises an ability score').check();
  await page.getByLabel('Ability raised by the feat').selectOption('constitution');
  await button(page, 'Submit').tap();
  await expect(page.getByRole('heading', { name: 'Second feat?' })).toBeVisible();
  await button(page, 'Lucky').tap();
  await button(page, 'Submit').tap();

  const feats = page.getByLabel('Features and feats');
  await expect(feats.getByText('Resilient')).toBeVisible();
  await expect(feats.getByText('Lucky')).toBeVisible();
  await expect(page.getByText('Strength: 12 → 14')).toBeVisible();
  await expect(page.getByText('Constitution: 15 → 16')).toBeVisible();
  // 6 + 3 for the level, and 1 for each of the 3 before it.
  await expect(page.getByText('Maximum hit points: 44 → 56')).toBeVisible();
  expect(posted[0].choices).toMatchObject({
    houseRules: true,
    advancement: { kind: 'both', asi: { strength: 2 }, feat: { name: null } },
    dmBonus: { kind: 'feat', feat: { name: null } },
  });
});

test('a DM bonus works at any level, and goes when the switch goes off', async ({ page }) => {
  const posted = await serve(page);
  await openForm(page, hero([['Fighter', 4]]));
  await page.getByLabel('Use DM house rules').check();
  await page.getByLabel('Bonus feat').check();
  await page.getByLabel('Feat name').fill('Lucky');
  await next(page);
  await expect(page.getByLabel('Features and feats').getByText('Lucky')).toBeVisible();
  await button(page, 'Back to choices').tap();
  await expect(page.getByLabel('Feat name')).toHaveValue('Lucky');
  await page.getByLabel('Use DM house rules').uncheck();
  await next(page);
  await expect(review(page)).toBeVisible();
  expect(posted[0].choices.dmBonus).toMatchObject({ feat: { name: 'Lucky' } });
  expect(posted[1].choices).toMatchObject({ houseRules: false, dmBonus: null });
});

test('the review comes before any change, and matches the sheet', async ({ page }) => {
  await serve(page, [], [{ name: 'Extra Attack', description: 'Attack twice.' }]);
  const character = hero([['Fighter', 4]]);
  await openForm(page, character);
  await next(page);
  await expect(review(page)).toBeFocused();
  await expect(page.getByText('Fighter: Level: 4 → 5')).toBeVisible();
  await expect(page.getByText('Maximum hit points: 44 → 52')).toBeVisible();
  await expect(page.getByText('Proficiency bonus: +2 → +3')).toBeVisible();
  await expect(page.getByText('Attack twice.')).toBeVisible();
  expect(await storedCharacter(page)).toEqual(character);

  await apply(page);
  await expect(page.getByText(/Fighter \(Chosen\) 5/).first()).toBeVisible();
  await goTo(page, 'Features');
  await expect(page.getByText('Extra Attack').first()).toBeVisible();
  expect(await storedCharacter(page)).toMatchObject({
    hitPointMaximum: '52',
    proficiencyBonus: '+3',
    classes: [{ name: 'Fighter', level: 5 }],
  });
});

test('the edition stays with the character', async ({ page }) => {
  await serve(page);
  await openForm(page, hero([['Fighter', 4]]));
  await expect(page.getByLabel('2024 rules')).toBeChecked();
  await page.getByLabel('2014 rules').check();
  await next(page);
  await expect(page.getByText('Rules: 2024 → 2014')).toBeVisible();
  await apply(page);

  await page.reload();
  await page.getByRole('button', { name: 'Menu' }).tap();
  const download = page.waitForEvent('download');
  await button(page, 'JSON').first().tap();
  const file = JSON.parse(await readFile(await (await download).path(), 'utf8'));
  expect(file.rulesEdition).toBe('2014');

  await page.evaluate(() => localStorage.clear());
  await page.goto('/', { waitUntil: 'networkidle' });
  await importCharacter(page, file);
  await startLevelUp(page);
  await expect(page.getByLabel('2014 rules')).toBeChecked();
});

for (const width of [320, 390, 1280]) {
  test(`every step suits a ${width}px screen`, async ({ page }) => {
    const suits = async () => {
      await expectNoOverflow(page);
      expect(await smallControls(page)).toEqual([]);
    };
    const options = Array.from({ length: 12 }, (_, i) => `Otherworldly Emanation of Balance ${i}`);
    await serve(
      page,
      [{ kind: 'feat', question: 'Which feat suits you best?', options, context: 'x'.repeat(90) }],
      [{ name: 'Incomprehensibility'.repeat(4), description: 'Long words. '.repeat(30) }],
    );
    await openForm(page, hero([['Fighter', 18], ['Order of the Everglade', 1]])); // prettier-ignore
    await page.setViewportSize({ width, height: 800 });
    await page.getByLabel('Fighter 18 → 19').check();
    await page.getByLabel('Hit die of Order of the Everglade').selectOption('8');
    await page.getByLabel('Rolled').check();
    await page.getByLabel('Use DM house rules').check();
    await page.getByLabel('Both ASI and feat').check();
    await page.getByLabel('Bonus feat').check();
    await page.getByLabel('This feat raises an ability score').last().check();
    await next(page);
    await suits();

    await page.getByLabel('Your roll on a d10').fill('7');
    await page.getByLabel('No bonus').check();
    await button(page, /^Strength/).tap();
    await page.getByLabel('Suggest some for me').check();
    await next(page);
    await button(page, options[3]).tap();
    await page.getByLabel('This feat raises an ability score').check();
    await suits();

    await button(page, 'Submit').tap();
    await expect(review(page)).toBeVisible();
    await suits();
  });
}
