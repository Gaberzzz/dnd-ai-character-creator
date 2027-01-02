import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import type { CharacterData } from '~/types/character';
import { toCharacterSpell } from '~/utils/spellLookup.server';
import { sampleCharacter } from '../fixtures/sampleCharacter';
import { recorded } from '../fixtures/srdSpells';
import {
  goTo,
  importCharacter,
  jsonFile,
  mockNetwork,
  SECTIONS,
  type SectionName,
} from './helpers';

const SIZES = {
  phone: { width: 375, height: 667 },
  desktop: { width: 1440, height: 900 },
};

type Spell = CharacterData['spells'][number];
/** As the app saves it: every spell outside its own list is marked as `none`. */
const srd = (name: string, changes: Partial<Spell> = {}): Spell => ({
  ...toCharacterSpell(recorded(name), { totalLevel: 1, spellSaveDC: '9' }),
  attackType: 'none',
  ...changes,
});
const SHIELD = srd('Bless', { name: 'Shield', concentration: false, higherLevels: undefined });

/** Level 5: four 1st-level slots, three 2nd and two 3rd. Wisdom +3, Constitution save +2. */
const cleric = (changes: Partial<CharacterData> = {}): CharacterData => ({
  ...sampleCharacter,
  characterName: 'Sister Maud',
  classes: [{ name: 'Cleric', subclass: 'Life', level: 5, description: '' }],
  wisdom: '16',
  spellcastingAbility: 'WIS',
  spellSaveDC: '14',
  spellAttackBonus: '+6',
  hitPointMaximum: '60',
  currentHitPoints: '60',
  temporaryHitPoints: '0',
  savingThrows: { constitution: { proficient: false, value: '+2' } },
  cantrips: [
    srd('Fire Bolt'),
    srd('Sacred Flame', { name: 'Guidance', concentration: true, damage: undefined, saveDC: '' }),
  ],
  spells: [
    srd('Bless'),
    srd('Cure Wounds'),
    srd('Detect Magic'),
    srd('Fireball'),
    srd('Hold Person'),
    srd('Inflict Wounds'),
    srd('Magic Missile'),
    srd('Moonbeam'),
    SHIELD,
    srd('Aid', { name: 'Odd Charm', level: '' }),
  ],
  ...changes,
});

/** Opens the sheet with dice that `force` can set. Returns the questions the page asked. */
async function open(page: Page, character = cleric()) {
  const asked: string[] = [];
  await page.addInitScript(() => {
    const random = Math.random;
    const queue: number[] = [];
    Object.assign(window, { forcedDice: queue });
    Math.random = () => queue.shift() ?? random();
  });
  page.on('dialog', (dialog) => {
    asked.push(dialog.message());
    return dialog.accept();
  });
  await mockNetwork(page);
  await page.goto('/', { waitUntil: 'networkidle' });
  await importCharacter(page, character);
  return asked;
}

const force = (page: Page, ...faces: number[]) =>
  page.evaluate(
    (values) => (window as unknown as { forcedDice: number[] }).forcedDice.push(...values),
    faces.map((face) => (face - 0.5) / 20),
  );

const isPhone = (page: Page) => page.viewportSize()!.width < 640;
const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: typeof name === 'string' }).filter({ visible: true });

async function openSection(page: Page, section: SectionName) {
  if (isPhone(page)) await goTo(page, section);
  else if (section !== 'Stats' && section !== 'Rolls') await button(page, section).click();
}

const row = (page: Page, name: string) =>
  button(page, new RegExp(`^${name} `)).and(page.locator('[aria-expanded]'));
/** The opened spell, with everything in it. */
const entry = (page: Page, name: string) => row(page, name).locator('xpath=..');
async function openSpell(page: Page, name: string, section: SectionName = 'Spells') {
  await openSection(page, section);
  await row(page, name).click();
  return entry(page, name);
}

const ways = (page: Page, name: string) => page.getByRole('group', { name: `Cast ${name} with` });
/** Casts a spell that is open already. */
async function cast(page: Page, name: string, way?: string | RegExp) {
  await button(page, `Cast ${name}`).click();
  if (way) await ways(page, name).getByRole('button', { name: way }).click();
}

const status = (page: Page) => page.getByRole('group', { name: 'Status', exact: true });
const concentration = (page: Page) =>
  status(page).getByRole('button', { name: /^Concentrating on / });
const save = (page: Page) => button(page, /^Roll concentration save/);
const panel = (page: Page) => page.getByRole('group', { name: 'Concentration', exact: true });
const undo = (page: Page) => status(page).getByRole('button', { name: /^Undo / });
const notice = (page: Page) => page.locator('[data-status-notice]');
const result = (page: Page) => page.getByRole('status');
const breakdowns = (page: Page) => page.locator('p.font-mono');

async function damage(page: Page, amount: number) {
  if (isPhone(page)) await button(page, /^Hit points/).click();
  const field = isPhone(page) ? 'Amount' : 'Amount to heal or damage';
  await page.getByLabel(field, { exact: true }).fill(String(amount));
  await button(page, 'Damage').click();
}

async function condition(page: Page, name: string) {
  await status(page)
    .getByRole('button', { name: /^Conditions: / })
    .click();
  await page.getByRole('switch', { name, exact: true }).click();
  await page.keyboard.press('Escape');
}

async function edit(page: Page) {
  if (await button(page, 'Menu').count()) await button(page, 'Menu').click();
  await button(page, 'Edit').click();
}

const saved = (page: Page): Promise<CharacterData> =>
  page.evaluate(
    () => JSON.parse(localStorage.getItem('dnd-creator:last-character')!).character as never,
  );
const on = (spell: string, level = 1, saves?: number[]): Partial<CharacterData> => ({
  concentratingOn: { spell, level, ...(saves && { saves }) },
});

/** Everything that screen readers hear about changes that aren't rolls, from now on. */
async function listen(page: Page): Promise<() => Promise<string[]>> {
  await page.evaluate(() => {
    const heard: string[] = [];
    Object.assign(window, { heard });
    const region = document.querySelector('[data-status-notice]')!;
    new MutationObserver(() => heard.push(region.textContent ?? '')).observe(region, {
      childList: true,
    });
  });
  return () => page.evaluate(() => (window as unknown as { heard: string[] }).heard);
}

for (const [device, size] of Object.entries(SIZES)) {
  test.describe(`on a ${device}`, () => {
    test.use({ viewport: size, hasTouch: device === 'phone' });

    test('a slot is counted, and the roll is three taps away', async ({ page }) => {
      await open(page);
      const spell = await openSpell(page, 'Cure Wounds');
      const heard = await listen(page);
      await button(page, 'Cast Cure Wounds').click();
      await expect(ways(page, 'Cure Wounds').getByRole('button')).toHaveText([
        '1st level, 4 of 4 left',
        '2nd level, 3 of 3 left',
        '3rd level, 2 of 2 left',
        'No slot',
        'Cancel',
      ]);
      await expect(button(page, '1st level, 4 of 4 left')).toBeFocused();
      await button(page, /^2nd level/).click();
      await spell.getByRole('button', { name: 'Heal 2d8 + 3' }).click();
      await expect(result(page)).toContainText('Cure Wounds (Healing)');

      await expect(ways(page, 'Cure Wounds')).toHaveCount(0);
      await expect(spell.getByText('Cast with a 2nd-level slot')).toBeVisible();
      await expect(spell.getByText('Rolls for 2nd level')).toBeVisible();
      expect((await saved(page)).usedSpellSlots).toEqual({ '2': 1 });
      expect(await heard()).toEqual(['Cast Cure Wounds with a 2nd-level slot']);

      await expect(undo(page)).toHaveAccessibleName('Undo casting Cure Wounds');
      await undo(page).click();
      expect(await saved(page)).not.toHaveProperty('usedSpellSlots');
      await expect(spell.getByText('Cast with a')).toHaveCount(0);
      await expect(spell.getByRole('button', { name: 'Heal 1d8 + 3', exact: true })).toBeVisible();
      await expect(page.getByText('Cure Wounds (Healing)').first()).toBeAttached();
    });

    test('without slots the reason shows, and No slot still works', async ({ page }) => {
      const before = cleric({ usedSpellSlots: { '3': 2 } });
      await open(page, before);
      await openSpell(page, 'Fireball');
      await cast(page, 'Fireball');
      await expect(ways(page, 'Fireball')).toContainText('No slots of 3rd level or higher left');
      await expect(ways(page, 'Fireball').getByRole('button')).toHaveText(['No slot', 'Cancel']);
      await button(page, 'No slot').click();
      await expect(entry(page, 'Fireball').getByText('Cast without a slot')).toBeVisible();
      await expect(notice(page)).toHaveText('Cast Fireball without a slot');
      expect((await saved(page)).usedSpellSlots).toEqual({ '3': 2 });

      await openSpell(page, 'Odd Charm');
      await cast(page, 'Odd Charm');
      await expect(ways(page, 'Odd Charm')).toContainText("This spell's level isn't known");
      await expect(ways(page, 'Odd Charm').getByRole('button')).toHaveText(['No slot', 'Cancel']);
    });

    test('a ritual spends nothing', async ({ page }) => {
      await open(page, cleric({ usedSpellSlots: { '1': 4, '2': 3, '3': 2 } }));
      await openSpell(page, 'Detect Magic');
      await cast(page, 'Detect Magic', 'As a ritual, 10 minutes longer');
      await expect(entry(page, 'Detect Magic').getByText('Cast as a ritual')).toBeVisible();
      await expect(concentration(page)).toHaveAccessibleName(/^Concentrating on Detect Magic, 1st/);
      expect((await saved(page)).usedSpellSlots).toEqual({ '1': 4, '2': 3, '3': 2 });
    });

    test('a cantrip is one tap, and its dice fit the level', async ({ page }) => {
      await open(page);
      const spell = await openSpell(page, 'Fire Bolt', 'Actions');
      await cast(page, 'Fire Bolt');
      await expect(spell.getByText('Cast', { exact: true })).toHaveCount(2);
      await expect(ways(page, 'Fire Bolt')).toHaveCount(0);
      await expect(notice(page)).toHaveText('Cast Fire Bolt');
      await expect(undo(page)).toHaveCount(0);
      // Saved as 1d10 and without a kind of attack, and the character is level 5.
      await expect(spell.getByRole('button', { name: 'Damage 2d10 fire' })).toBeVisible();
      await button(page, 'Advantage').click();
      await force(page, 9, 20);
      await spell.getByRole('button', { name: 'Attack +6' }).click();
      await expect(result(page)).toContainText('advantage: 20 over 9');
      await expect(spell.getByRole('switch', { name: 'Fire Bolt crit' })).toBeChecked();
      await spell.getByRole('button', { name: 'Damage 2d10 fire' }).click();
      await expect(result(page)).toContainText('Fire Bolt (Crit damage)');
    });

    test('a spell without rolls only confirms the cast', async ({ page }) => {
      await open(page);
      const spell = await openSpell(page, 'Shield');
      await cast(page, 'Shield', /^1st level/);
      await expect(spell.getByText('Cast with a 1st-level slot')).toBeVisible();
      await expect(spell.getByRole('button', { name: /^(Attack|Damage|Heal)/ })).toHaveCount(0);
      await expect(concentration(page)).toHaveCount(0);
    });

    test('backing out changes nothing, and a double tap casts once', async ({ page }) => {
      await open(page, cleric(on('Bless', 1)));
      const before = await saved(page);
      await openSpell(page, 'Hold Person');
      const picker = ways(page, 'Hold Person');
      const warning = picker.getByText('This ends Bless.');
      await cast(page, 'Hold Person');
      await expect(warning).toBeVisible();
      await button(page, 'Cancel').click();
      await expect(picker).toHaveCount(0);
      await expect(button(page, 'Cast Hold Person')).toBeFocused();
      await cast(page, 'Hold Person');
      await page.keyboard.press('Escape');
      await expect(picker).toHaveCount(0);
      await cast(page, 'Hold Person');
      await page.getByRole('heading', { name: 'Spells', exact: true }).click();
      await expect(picker).toHaveCount(0);
      expect(await saved(page)).toEqual(before);

      await cast(page, 'Hold Person');
      await button(page, /^2nd level/).dblclick();
      expect(await saved(page)).toMatchObject({
        usedSpellSlots: { '2': 1 },
        ...on('Hold Person', 2),
      });
    });

    test('rolls work without casting, and Edit mode has no Cast button', async ({ page }) => {
      await open(page);
      const spell = await openSpell(page, 'Inflict Wounds');
      await spell.getByRole('button', { name: 'Damage 3d10 necrotic' }).click();
      await expect(result(page)).toContainText('Inflict Wounds (Damage)');
      await expect(spell.getByRole('button', { name: /^Heal/ })).toHaveCount(0);
      expect(await saved(page)).not.toHaveProperty('usedSpellSlots');
      await edit(page);
      await expect(button(page, /^Cast /)).toHaveCount(0);
    });

    test('slots read as how many are left', async ({ page }) => {
      await open(page, cleric({ usedSpellSlots: { '1': 1 } }));
      await openSection(page, 'Spells');
      const first = page
        .getByRole('button', { name: 'Use a 1st level slot' })
        .locator('xpath=../..');
      const filled = first.locator('[aria-hidden] .bg-orange-500');
      await expect(first).toContainText('3 of 4 left');
      await expect(filled).toHaveCount(3);
      await first.getByText('Use', { exact: true }).click();
      await expect(first).toContainText('2 of 4 left');
      await expect(filled).toHaveCount(2);
      await first.getByText('Restore', { exact: true }).click();
      await first.getByText('Restore', { exact: true }).click();
      await expect(first).toContainText('4 of 4 left');
      await expect(button(page, 'Restore a 1st level slot')).toBeDisabled();
    });

    test('concentration shows in every section', async ({ page }) => {
      await open(page);
      await openSpell(page, 'Bless');
      const heard = await listen(page);
      await cast(page, 'Bless', /^1st level/);
      expect(await heard()).toEqual(['Cast Bless with a 1st-level slot. Concentrating on Bless']);
      for (const section of SECTIONS) {
        await openSection(page, section);
        await expect(concentration(page)).toHaveText('Concentrating: Bless');
        await expect(concentration(page)).toBeInViewport({ ratio: 1 });
      }
      await page.reload();
      await expect(concentration(page)).toHaveAccessibleName(
        'Concentrating on Bless, 1st level. Change',
      );
    });

    test('casting the same spell, or a cantrip, warns too', async ({ page }) => {
      await open(page, cleric(on('Bless', 1, [5])));
      await openSpell(page, 'Bless');
      await cast(page, 'Bless');
      await expect(ways(page, 'Bless').getByText('This ends Bless.')).toBeVisible();
      await button(page, /^2nd level/).click();
      expect(await saved(page)).toMatchObject(on('Bless', 2));
      await expect(save(page)).toHaveCount(0);

      await openSpell(page, 'Guidance', 'Actions');
      await cast(page, 'Guidance');
      const picker = ways(page, 'Guidance');
      await expect(picker.getByText('This ends Bless.')).toBeVisible();
      await expect(picker.getByRole('button')).toHaveText(['Cast', 'Cancel']);
      await picker.getByRole('button', { name: 'Cast', exact: true }).click();
      await expect(concentration(page)).toHaveAccessibleName('Concentrating on Guidance. Change');
    });

    test('damage asks for a save at the right DC', async ({ page }) => {
      await open(page, cleric(on('Bless')));
      const heard = await listen(page);
      await damage(page, 30);
      await expect(save(page)).toHaveAccessibleName('Roll concentration save, DC 15');
      await expect(save(page)).toBeInViewport({ ratio: 1 });
      expect(await heard()).toEqual(['Concentration save, DC 15']);
      // 13 + 2 is exactly enough.
      await force(page, 13);
      await save(page).click();
      await expect(result(page)).toContainText('Kept Bless');
      await expect(result(page)).toContainText('13 + 2 = 15');
      await expect(save(page)).toHaveCount(0);
      await expect(concentration(page)).toBeVisible();

      await damage(page, 5);
      await expect(save(page)).toHaveAccessibleName('Roll concentration save, DC 10');
      await button(page, 'Advantage').click();
      await force(page, 3, 7);
      await save(page).click();
      await expect(result(page)).toContainText('Lost Bless');
      await expect(result(page)).toContainText('advantage: 7 over 3');
      await expect(button(page, 'Normal')).toHaveAttribute('aria-pressed', 'true');
      await expect(concentration(page)).toHaveCount(0);
      // The roll says it, so nothing else does.
      expect(await heard()).toEqual(['Concentration save, DC 15', 'Concentration save, DC 10']);

      await expect(undo(page)).toHaveAccessibleName('Undo concentration save');
      await undo(page).click();
      await expect(save(page)).toHaveAccessibleName('Roll concentration save, DC 10');
    });

    test('each hit needs its own save, also after a reload', async ({ page }) => {
      await open(page, cleric(on('Bless')));
      await damage(page, 5);
      await damage(page, 30);
      await page.reload();
      await expect(concentration(page)).toHaveAccessibleName(
        'Concentrating on Bless, 1st level. Save DC 10 due, 1 more after it. Change',
      );
      await concentration(page).click();
      await expect(panel(page)).toContainText('DC 10 for 5 damage; DC 15 for 30 damage');
      await panel(page).getByRole('button', { name: 'Passed' }).click();
      await expect(notice(page)).toHaveText('Kept Bless');
      await expect(save(page)).toHaveAccessibleName('Roll concentration save, DC 15');
      await panel(page).getByRole('button', { name: 'Failed' }).click();
      await expect(notice(page)).toHaveText('Concentration on Bless ended');
      await expect(panel(page)).toHaveCount(0);
      await undo(page).click();
      await undo(page).click();
      expect(await saved(page)).toMatchObject(on('Bless', 1, [5, 30]));

      await concentration(page).click();
      await panel(page).getByRole('button', { name: 'End concentration' }).click();
      await expect(concentration(page)).toHaveCount(0);
      await expect(undo(page)).toHaveAccessibleName('Undo ending Bless');
    });

    test('a save bonus that is no number is left to the player', async ({ page }) => {
      const savingThrows = { constitution: { proficient: false, value: 'good' } };
      await open(page, cleric({ ...on('Bless', 1, [30]), savingThrows }));
      const rolls = await breakdowns(page).count();
      await save(page).click();
      await expect(panel(page).getByRole('alert')).toContainText("can't be rolled here");
      expect(await breakdowns(page).count()).toBe(rolls);
      await expect(save(page)).toBeVisible();
    });

    test('0 HP ends it, and undo brings it back', async ({ page }) => {
      await open(page, cleric({ ...on('Bless', 1, [5]), currentHitPoints: '20' }));
      const before = await saved(page);
      await damage(page, 20);
      await expect(notice(page)).toHaveText('Dying. Concentration on Bless ended');
      await expect(concentration(page)).toHaveCount(0);
      await expect(save(page)).toHaveCount(0);
      await undo(page).click();
      expect(await saved(page)).toEqual(before);

      const current = page.getByLabel('Current hit points');
      await edit(page);
      await current.fill('0');
      await button(page, 'Cancel').click();
      await expect(concentration(page)).toBeVisible();
      await edit(page);
      await current.fill('0');
      await button(page, 'Save').click();
      await expect(concentration(page)).toHaveCount(0);
      expect(await saved(page)).not.toHaveProperty('concentratingOn');
    });

    test('a condition that ends it only offers to', async ({ page }) => {
      await open(page, cleric(on('Bless')));
      await condition(page, 'Poisoned');
      await expect(page.getByText('ends it')).toHaveCount(0);
      await condition(page, 'Stunned');
      await expect(concentration(page)).toContainText('Stunned ends it');
      expect(await saved(page)).toMatchObject(on('Bless'));
      await button(page, 'End concentration on Bless').click();
      await expect(concentration(page)).toHaveCount(0);
      await expect(notice(page)).toHaveText('Concentration on Bless ended');
      await undo(page).click();
      await expect(concentration(page)).toContainText('Stunned ends it');
    });

    test('a long rest ends it, and a file keeps it', async ({ page }) => {
      const character = cleric({ ...on('Bless', 2, [30]), usedSpellSlots: { '2': 1 } });
      const asked = await open(page, character);
      const before = await saved(page);
      const download = page.waitForEvent('download');
      if (isPhone(page)) await button(page, 'Menu').click();
      await button(page, 'Export JSON').click();
      const file = await readFile(await (await download).path(), 'utf8');
      expect(JSON.parse(file)).toMatchObject(on('Bless', 2, [30]));

      await button(page, 'Long Rest').click();
      expect(asked.at(-1)).toContain('It also ends concentration on Bless.');
      await expect(concentration(page)).toHaveCount(0);
      await undo(page).click();
      expect(await saved(page)).toEqual(before);

      await button(page, 'Long Rest').click();
      await button(page, 'Long Rest').click();
      expect(asked.at(-1)).not.toContain('concentration');
      await page.locator('input[type=file]').setInputFiles(jsonFile(file));
      await expect(save(page)).toHaveAccessibleName('Roll concentration save, DC 15');
    });

    test('a higher slot gives the right dice, or says it doesn’t know', async ({ page }) => {
      await open(page, cleric({ classes: [{ name: 'Wizard', subclass: '', level: 9 }] }));
      const fireball = await openSpell(page, 'Fireball');
      await expect(fireball.getByText('DEX save, DC 14')).toBeVisible();
      await expect(row(page, 'Fireball')).toContainText('DEX 14');
      await cast(page, 'Fireball', /^5th level/);
      await expect(fireball.getByText('Rolls for 5th level')).toBeVisible();
      await fireball.getByRole('button', { name: 'Damage 10d6 fire' }).click();
      await expect(result(page)).toContainText('Fireball (Damage)');

      const missile = await openSpell(page, 'Magic Missile');
      const own = await missile.getByRole('button', { name: /^Damage/ }).innerText();
      await cast(page, 'Magic Missile', /^2nd level/);
      await expect(missile.getByRole('button', { name: /^Damage/ })).toHaveText(own);
      const unsure = 'These dice are for 1st level. See At Higher Levels.';
      await expect(missile.getByText(unsure)).toBeVisible();
      await expect(missile.getByText('one more dart')).toBeVisible();
      // Only the last cast keeps its level.
      await expect(fireball.getByRole('button', { name: 'Damage 8d6 fire' })).toBeVisible();
    });

    test('a spell that goes on keeps its dice after a reload', async ({ page }) => {
      await open(page);
      await openSpell(page, 'Moonbeam');
      await cast(page, 'Moonbeam', /^3rd level/);
      await page.reload();
      const moonbeam = await openSpell(page, 'Moonbeam');
      await expect(moonbeam.getByRole('button', { name: 'Damage 3d10 radiant' })).toBeVisible();
      await openSpell(page, 'Cure Wounds');
      await cast(page, 'Cure Wounds', /^1st level/);
      await expect(moonbeam.getByRole('button', { name: 'Damage 3d10 radiant' })).toBeVisible();
      await openSpell(page, 'Bless');
      await cast(page, 'Bless', /^1st level/);
      await expect(moonbeam.getByRole('button', { name: 'Damage 2d10 radiant' })).toBeVisible();
    });
  });
}
