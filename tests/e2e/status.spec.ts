import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import type { CharacterData } from '~/types/character';
import { sampleCaster } from '../fixtures/sampleCaster';
import { samplePaladin } from '../fixtures/samplePaladin';
import { goTo, importCharacter, jsonFile, mockNetwork, SECTIONS } from './helpers';

const SIZES = {
  phone: { width: 375, height: 667 },
  desktop: { width: 1440, height: 900 },
};

const hero = (changes: Partial<CharacterData> = {}): CharacterData => ({
  ...samplePaladin,
  currentHitPoints: '28',
  temporaryHitPoints: '0',
  ...changes,
});
const dying = (changes: Partial<CharacterData> = {}) => hero({ currentHitPoints: '0', ...changes });

/** Opens the sheet with dice that `force` can set. */
async function open(page: Page, character: CharacterData) {
  await page.addInitScript(() => {
    const random = Math.random;
    const queue: number[] = [];
    Object.assign(window, { forcedDice: queue });
    Math.random = () => queue.shift() ?? random();
  });
  // Otherwise Playwright answers no to the long rest question.
  page.on('dialog', (dialog) => dialog.accept());
  await mockNetwork(page);
  await page.goto('/', { waitUntil: 'networkidle' });
  await importCharacter(page, character);
}

const force = (page: Page, ...faces: number[]) =>
  page.evaluate(
    (values) => (window as unknown as { forcedDice: number[] }).forcedDice.push(...values),
    faces.map((face) => (face - 0.5) / 20),
  );

const isPhone = (page: Page) => page.viewportSize()!.width < 640;
const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: typeof name === 'string' }).filter({ visible: true });
const toggle = (page: Page, name: string) =>
  page.getByRole('switch', { name, exact: true }).filter({ visible: true });

const status = (page: Page) => page.getByRole('group', { name: 'Status', exact: true });
const state = (page: Page) => status(page).getByRole('button', { name: /^(Unconscious|Dead)/ });
const conditions = (page: Page) => status(page).getByRole('button', { name: /^Conditions: / });
const undo = (page: Page) => status(page).getByRole('button', { name: /^Undo / });
const save = (page: Page) => button(page, 'Death save');
/** What screen readers hear about changes that aren't rolls. */
const notice = (page: Page) => page.locator('[data-status-notice]');
/** The line under a roll, in the pop-up or, on desktop, in the hidden region. */
const result = (page: Page) => page.getByRole('status');

async function change(page: Page, amount: number, how: 'Damage' | 'Heal', crit = false) {
  if (isPhone(page)) await button(page, /^Hit points/).click();
  const field = isPhone(page) ? 'Amount' : 'Amount to heal or damage';
  await page.getByLabel(field, { exact: true }).fill(String(amount));
  if (crit) await toggle(page, 'Damage is a crit').click();
  await button(page, how).click();
}

async function setTemp(page: Page, keys: string) {
  if (isPhone(page)) await button(page, /^Hit points/).click();
  else await page.getByTitle('Click to set temp HP').click();
  await page.getByLabel(isPhone(page) ? 'Temporary HP' : 'Temporary hit points').focus();
  await page.keyboard.press('ControlOrMeta+a');
  for (const key of keys) await page.keyboard.press(key);
  if (isPhone(page)) await button(page, 'Close').click();
  else await page.keyboard.press('Enter');
}

/** The saved character, which a reload would open. */
const saved = (page: Page): Promise<CharacterData> =>
  page.evaluate(
    () => JSON.parse(localStorage.getItem('dnd-creator:last-character')!).character as never,
  );
const hp = async (page: Page) => {
  const c = await saved(page);
  return [c.currentHitPoints, c.temporaryHitPoints];
};

async function eachSection(page: Page, check: () => Promise<void>) {
  for (const section of SECTIONS) {
    if (isPhone(page)) await goTo(page, section);
    else if (section === 'Stats' || section === 'Rolls') continue;
    else await button(page, section).click();
    await check();
  }
}

async function edit(page: Page) {
  if (await button(page, 'Menu').count()) await button(page, 'Menu').click();
  await button(page, 'Edit').click();
}

async function importOver(page: Page, character: CharacterData) {
  await page.locator('input[type=file]').setInputFiles(jsonFile(character));
  await expect(page.getByRole('heading', { name: character.characterName })).toBeVisible();
}

for (const [device, size] of Object.entries(SIZES)) {
  test.describe(`on a ${device}`, () => {
    test.use({ viewport: size, hasTouch: device === 'phone' });

    test('reaching 0 shows dying in every section', async ({ page }) => {
      await open(page, hero({ currentHitPoints: '8' }));
      await expect(state(page)).toHaveCount(0);
      await change(page, 12, 'Damage');
      await expect(notice(page)).toHaveText('Dying');
      await eachSection(page, async () => {
        await expect(state(page)).toHaveAccessibleName(
          'Unconscious, dying, 0 successes, 0 failures. Change',
        );
        await expect(state(page)).toBeInViewport({ ratio: 1 });
        await expect(save(page)).toBeInViewport({ ratio: 1 });
      });
    });

    test('death saves count, and end in stable, dead or 1 HP', async ({ page }) => {
      await open(page, dying());
      const roll = async (die: number, outcome: string) => {
        await force(page, die);
        await save(page).click();
        await expect(result(page)).toContainText(outcome);
      };
      await roll(1, 'Two failures: 2 of 3');
      await roll(10, 'Success: 1 of 3');
      await expect(state(page)).toContainText('Saved 1/3');
      await expect(state(page)).toContainText('Failed 2/3');
      await page.reload();
      await expect(state(page)).toContainText('Failed 2/3');
      await roll(9, 'Third failure: dead');
      await expect(state(page)).toHaveAccessibleName('Dead. Change');
      await expect(save(page)).toHaveCount(0);

      await importOver(page, dying({ deathSaves: { successes: 2, failures: 2 } }));
      await roll(19, 'Third success: stable');
      await expect(state(page)).toHaveAccessibleName('Unconscious, stable. Change');
      await expect(save(page)).toHaveCount(0);

      await importOver(page, dying({ deathSaves: { successes: 2, failures: 2 } }));
      await roll(20, 'Back up with 1 HP');
      await expect(state(page)).toHaveCount(0);
      expect(await saved(page)).not.toHaveProperty('deathSaves');
      expect((await hp(page))[0]).toBe('1');
    });

    test('a death save can have advantage', async ({ page }) => {
      await open(page, dying());
      await button(page, 'Advantage').click();
      await force(page, 9, 15);
      await save(page).click();
      await expect(result(page)).toContainText('15 + 0 = 15 (advantage: 15 over 9)');
      await expect(state(page)).toContainText('Saved 1/3');
      await expect(button(page, 'Normal')).toHaveAttribute('aria-pressed', 'true');
    });

    test('marks can be set by hand', async ({ page }) => {
      await open(page, dying());
      await state(page).click();
      await button(page, '2 failures').click();
      await button(page, '1 success').click();
      await expect(state(page)).toContainText('Failed 2/3');
      await expect(notice(page)).toHaveText('Dying: 1 of 3 successes');
      await button(page, '2 failures').click();
      await expect(state(page)).toContainText('Failed 1/3');
      await button(page, '3 failures').click();
      await expect(state(page)).toHaveAccessibleName('Dead. Change');
      await button(page, 'Not dead').click();
      await expect(state(page)).toContainText('Failed 2/3');
      await button(page, 'Stable').click();
      await expect(state(page)).toHaveAccessibleName('Unconscious, stable. Change');
      await button(page, 'Not stable').click();
      await expect(state(page)).toContainText('Failed 0/3');
      await page.keyboard.press('Escape');
      await expect(button(page, '2 failures')).toHaveCount(0);
    });

    test('hit points from Edit mode and older files', async ({ page }) => {
      await open(page, dying({ deathSaves: { successes: 1, failures: 1 } }));
      const current = page.getByLabel('Current hit points');
      await edit(page);
      await expect(status(page)).toHaveCount(0);
      await current.fill('5');
      await button(page, 'Cancel').click();
      await expect(state(page)).toContainText('Failed 1/3');
      await edit(page);
      await current.fill('5');
      await button(page, 'Save').click();
      await expect(state(page)).toHaveCount(0);
      expect(await saved(page)).not.toHaveProperty('deathSaves');
      await edit(page);
      await current.fill('0');
      await button(page, 'Save').click();
      await expect(state(page)).toContainText('Failed 0/3');
      await importOver(page, hero({ currentHitPoints: '' }));
      await expect(state(page)).toHaveCount(0);
    });

    test('damage and healing at 0', async ({ page }) => {
      await open(page, hero({ currentHitPoints: '5' }));
      if (isPhone(page)) await button(page, /^Hit points/).click();
      await expect(toggle(page, 'Damage is a crit')).toHaveCount(0);
      if (isPhone(page)) await button(page, 'Close').click();
      await change(page, 5, 'Damage');

      await change(page, 3, 'Damage', true);
      await expect(state(page)).toContainText('Failed 2/3');
      await expect(notice(page)).toHaveText('Dying: 2 of 3 failures');
      if (isPhone(page)) await button(page, /^Hit points/).click();
      await expect(toggle(page, 'Damage is a crit')).toHaveAttribute('aria-checked', 'false');
      if (isPhone(page)) await button(page, 'Close').click();

      await change(page, 1, 'Heal');
      await expect(state(page)).toHaveCount(0);
      await expect(notice(page)).toHaveText('No longer dying');

      await change(page, 29, 'Damage');
      await expect(state(page)).toContainText('the damage left over reached the HP maximum');
      await state(page).click();
      await button(page, 'Not dead').click();
      await expect(state(page)).toContainText('Failed 0/3');
    });

    test('the long rest question fits the character', async ({ page }) => {
      const asked: string[] = [];
      page.on('dialog', (dialog) => asked.push(dialog.message()));
      await open(page, hero());
      await button(page, 'Long Rest').click();
      await importOver(page, dying({ exhaustion: 2 }));
      await button(page, 'Long Rest').click();
      const [first, second] = asked.filter((text) => text.startsWith('Take a long rest?'));
      expect(first).not.toMatch(/exhaustion|death saves/);
      expect(second).toMatch(/exhaustion/);
      expect(second).toMatch(/death saves/);
    });

    test('one undo puts a mistyped hit back', async ({ page }) => {
      await open(
        page,
        hero({ hitPointMaximum: '60', currentHitPoints: '45', temporaryHitPoints: '10' }),
      );
      await expect(undo(page)).toHaveCount(0);
      await change(page, 50, 'Damage');
      await expect(undo(page)).toHaveAccessibleName('Undo 50 damage');
      await undo(page).click();
      expect(await hp(page)).toEqual(['45', '10']);
      await expect(notice(page)).toHaveText('Undone: 50 damage');
      await expect(undo(page)).toHaveCount(0);
    });

    test('undo goes back through the last 10 changes', async ({ page }) => {
      await open(page, hero({ currentHitPoints: '20' }));
      await change(page, 3, 'Damage');
      await change(page, 2, 'Heal');
      await setTemp(page, '12');
      expect(await hp(page)).toEqual(['19', '12']);
      for (const [name, expected] of [
        ['temporary HP', ['19', '0']],
        ['2 healing', ['17', '0']],
        ['3 damage', ['20', '0']],
      ] as const) {
        await expect(undo(page)).toHaveAccessibleName(`Undo ${name}`);
        await undo(page).click();
        expect(await hp(page)).toEqual(expected);
      }
      for (let i = 0; i < 12; i++) await change(page, 1, 'Damage');
      for (let i = 0; i < 10; i++) await undo(page).click();
      await expect(undo(page)).toHaveCount(0);
      expect((await hp(page))[0]).toBe('18');
    });

    test('undo covers death saves, smites and a long rest', async ({ page }) => {
      await open(page, dying({ deathSaves: { successes: 0, failures: 2 } }));
      const before = await saved(page);
      await force(page, 4);
      await save(page).click();
      await expect(state(page)).toHaveAccessibleName('Dead. Change');
      await undo(page).click();
      expect(await saved(page)).toEqual(before);

      await button(page, 'Long Rest').click();
      await expect(state(page)).toHaveCount(0);
      await undo(page).click();
      expect(await saved(page)).toEqual(before);

      await button(page, 'Actions').click();
      await button(page, 'Divine Smite').first().click();
      await button(page, /^1st level/).click();
      expect((await saved(page)).usedSpellSlots).toEqual({ '1': 1 });
      await expect(undo(page)).toHaveAccessibleName('Undo Divine Smite slot');
      await undo(page).click();
      expect(await saved(page)).toEqual(before);
      await expect(page.getByText('Divine Smite (Damage)').first()).toBeAttached();
    });

    test('undo and edits leave each other alone', async ({ page }) => {
      await open(page, hero());
      await change(page, 5, 'Damage');
      await edit(page);
      await expect(undo(page)).toHaveCount(0);
      await page.getByLabel('Character Name').fill('Dame Ada');
      await button(page, 'Save').click();
      await undo(page).click();
      expect(await saved(page)).toMatchObject({
        characterName: 'Dame Ada',
        currentHitPoints: '28',
      });

      await change(page, 5, 'Damage');
      await edit(page);
      await page.getByLabel('Maximum hit points').fill('40');
      await button(page, 'Save').click();
      await expect(undo(page)).toHaveCount(0);

      await edit(page);
      await button(page, 'Long Rest').click();
      await button(page, 'Cancel').click();
      await expect(undo(page)).toHaveAccessibleName('Undo long rest');
      await undo(page).click();
      expect((await hp(page))[0]).toBe('23');

      await change(page, 5, 'Damage');
      await page.reload();
      await expect(conditions(page)).toBeVisible();
      await expect(undo(page)).toHaveCount(0);
      await change(page, 1, 'Damage');
      await importOver(page, hero());
      await expect(undo(page)).toHaveCount(0);
    });

    test('conditions show beside HP, with reminders', async ({ page }) => {
      await open(page, hero({ currentHitPoints: '0' }));
      await expect(conditions(page)).toHaveAccessibleName('Conditions: none. Change');
      await conditions(page).click();
      await expect(page.getByText('Disadvantage on attacks and ability checks.')).toBeVisible();
      const switches = page.getByRole('group', { name: 'Conditions' }).getByRole('switch');
      await expect(switches).toHaveCount(14);
      const order = await switches.allInnerTexts();
      await toggle(page, 'Unconscious').click();
      await expect(notice(page)).toHaveText('Unconscious on');
      await toggle(page, 'Poisoned').click();
      await toggle(page, 'Prone').click();
      expect((await switches.allInnerTexts()).map((t) => t.trim())).toEqual(
        order.map((t) => t.trim()),
      );
      await expect(button(page, 'Less exhaustion')).toBeDisabled();
      await button(page, 'More exhaustion').click();
      await button(page, 'More exhaustion').click();
      await expect(page.getByText('−4 to d20 tests and −10 feet of speed.')).toBeVisible();
      await page.keyboard.press('Escape');

      await eachSection(page, async () => {
        await expect(conditions(page)).toHaveText(/Exhaustion 2, Unconscious, \+2 more/);
        await expect(conditions(page)).toBeInViewport({ ratio: 1 });
      });
      const all = 'Conditions: Exhaustion 2, Unconscious, Poisoned, Prone. Change';
      await expect(conditions(page)).toHaveAccessibleName(all);
      await conditions(page).click();
      await expect(switches.first()).toHaveAccessibleName('Poisoned');
      for (let i = 0; i < 4; i++) await button(page, 'More exhaustion').click();
      await expect(button(page, 'More exhaustion')).toBeDisabled();
      await expect(page.getByText('At level 6 the character dies.')).toBeVisible();
      await button(page, 'Close').click();

      // None of it changes hit points, and healing switches nothing off.
      await change(page, 5, 'Heal');
      const after = { exhaustion: 6, conditions: ['unconscious', 'poisoned', 'prone'] };
      expect(await saved(page)).toMatchObject({ ...after, currentHitPoints: '5' });
      await button(page, /^Roll Initiative/).click();
      await expect(result(page)).toContainText(' + 5 = ');
      await page.reload();
      await expect(conditions(page)).toHaveAccessibleName(/Exhaustion 6, Unconscious/);
    });

    test('status survives an export and a long rest', async ({ page }) => {
      const on = { exhaustion: 3, conditions: ['poisoned'], inspiration: true as const };
      await open(page, hero({ ...on, currentHitPoints: '20' }));
      const download = page.waitForEvent('download');
      if (isPhone(page)) await button(page, 'Menu').click();
      await button(page, 'Export JSON').click();
      const file = await (await download).path();
      expect(JSON.parse(await readFile(file, 'utf8'))).toMatchObject(on);

      await button(page, 'Long Rest').click();
      expect(await saved(page)).toMatchObject({ ...on, exhaustion: 2 });
      await undo(page).click();
      expect((await saved(page)).exhaustion).toBe(3);
      await button(page, 'Long Rest').click();
      await conditions(page).click();
      await button(page, 'Less exhaustion').click();
      await page.keyboard.press('Escape');
      await undo(page).click();
      expect(await saved(page)).toMatchObject({ exhaustion: 1, currentHitPoints: '20' });
    });

    test('Inspiration is one tap in every section', async ({ page }) => {
      await open(page, hero());
      const inspiration = toggle(page, 'Inspiration');
      await button(page, 'Advantage').click();
      await expect(inspiration).toHaveAttribute('aria-checked', 'false');
      await inspiration.click();
      await expect(notice(page)).toHaveText('Inspiration on');
      await eachSection(page, async () => {
        await expect(inspiration).toHaveAttribute('aria-checked', 'true');
        await expect(inspiration).toBeInViewport({ ratio: 1 });
      });
      await expect(button(page, 'Advantage')).toHaveAttribute('aria-pressed', 'true');
      await expect(undo(page)).toHaveCount(0);
      await page.reload();
      await expect(inspiration).toHaveAttribute('aria-checked', 'true');
      await inspiration.click();
      await expect(inspiration).toHaveAttribute('aria-checked', 'false');
      expect(await saved(page)).not.toHaveProperty('inspiration');
    });
  });
}

test('undo gives back spell slots, pact slots and sorcery points', async ({ page }) => {
  await page.setViewportSize(SIZES.phone);
  await open(page, sampleCaster);
  const before = await saved(page);
  await goTo(page, 'Spells');
  await button(page, 'Use a 1st level slot').click();
  await expect(undo(page)).toHaveAccessibleName('Undo 1st-level slot');
  await button(page, 'Use a pact slot').click();
  await expect(undo(page)).toHaveAccessibleName('Undo pact slot');
  await undo(page).click();
  await undo(page).click();
  expect(await saved(page)).toEqual(before);
});
