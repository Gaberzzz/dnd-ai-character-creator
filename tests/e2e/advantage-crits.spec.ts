import { expect, test, type Page } from '@playwright/test';
import type { CharacterData } from '~/types/character';
import { samplePaladin } from '../fixtures/samplePaladin';
import { goTo, mockNetwork, importCharacter, SECTIONS, type SectionName } from './helpers';

const SPELL = {
  school: 'Evocation',
  castingTime: '1 action',
  range: '120 feet',
  duration: 'Instantaneous',
  concentration: false,
  ritual: false,
  components: 'V, S',
};

/** The sample Paladin with all six saves, a skill, and a spell of each kind. */
const hero: CharacterData = {
  ...samplePaladin,
  savingThrows: {
    strength: { proficient: false, value: '+4' },
    dexterity: { proficient: false, value: '+0' },
    constitution: { proficient: false, value: '+2' },
    intelligence: { proficient: false, value: '+0' },
    wisdom: { proficient: true, value: '+5' },
    charisma: { proficient: true, value: '+6' },
  },
  attacks: [
    { name: 'Longsword', atkBonus: '+7', damage: '1d8 + 4 slashing' },
    { name: 'Longbow', atkBonus: '+3', damage: '1d8 piercing' },
    { name: 'Breath Weapon', atkBonus: 'DC 13 DEX', damage: '2d6 lightning' },
  ],
  currentHitPoints: '10',
  cantrips: [
    { ...SPELL, name: 'Fire Bolt', level: '0', description: 'Fire.', damage: '2d10 fire' },
  ],
  spells: [{ ...SPELL, name: 'Cure Wounds', level: '1', description: 'A creature regains HP.' }],
};

const SIZES = {
  phone: { width: 375, height: 667 },
  desktop: { width: 1440, height: 900 },
};

/** Opens the sheet with dice that `force` can set. */
async function openWithDice(page: Page, character = hero, sharedRolls: unknown[] = []) {
  await page.addInitScript(() => {
    const random = Math.random;
    const queue: number[] = [];
    Object.assign(window, { forcedDice: queue });
    Math.random = () => queue.shift() ?? random();
  });
  await mockNetwork(page, sharedRolls);
  await page.goto('/', { waitUntil: 'networkidle' });
  await importCharacter(page, character);
}

/** The next dice show these faces. All of them must be rolled by the next roll. */
const force = (page: Page, faces: number[], sides = 20) =>
  page.evaluate(
    (values) => (window as unknown as { forcedDice: number[] }).forcedDice.push(...values),
    faces.map((face) => (face - 0.5) / sides),
  );

async function open(page: Page, section: SectionName) {
  if (page.viewportSize()!.width < 640) await goTo(page, section);
  else if (section !== 'Stats' && section !== 'Rolls') {
    await page.getByRole('button', { name: section, exact: true }).click();
  }
}

const shown = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: typeof name === 'string' }).filter({ visible: true });
/** A roll by the start of its name: the rest is its modifier. */
const roll = (page: Page, name: string) => shown(page, new RegExp(`^Roll ${name}`));
const bar = (page: Page) => page.getByRole('group', { name: 'Next d20 roll' });
const mode = (page: Page, name: 'Disadvantage' | 'Normal' | 'Advantage') =>
  bar(page).getByRole('button', { name, exact: true });
const history = (page: Page) =>
  page
    .getByRole('heading', { name: 'Roll History', includeHidden: true })
    .locator('xpath=ancestor::div[contains(@class, "flex-col")][1]');
const breakdowns = (page: Page) => history(page).locator('p.font-mono');

const crit = (page: Page, attack: string) =>
  page.getByRole('switch', { name: `${attack} crit`, exact: true }).filter({ visible: true });
/** The one status region that screen readers hear at this width. */
const announced = (page: Page) => page.getByRole('status');

/** The pop-up can cover the next row to click. */
async function closeResult(page: Page) {
  const result = page.getByRole('status').getByRole('button');
  if (await result.count()) await result.click();
}

async function edit(page: Page) {
  if (await shown(page, 'Menu').count()) await shown(page, 'Menu').click();
  await shown(page, 'Edit').click();
}

for (const [device, size] of Object.entries(SIZES)) {
  test.describe(`on a ${device}`, () => {
    test.use({ viewport: size, hasTouch: device === 'phone' });

    test('every kind of d20 roll can have advantage, once', async ({ page }) => {
      await openWithDice(page);
      const rolls: [SectionName, string, string][] = [
        ['Actions', 'Longsword Attack', '15 + 7 = 22'],
        ['Stats', 'Wisdom Save', '15 + 5 = 20'],
        ['Stats', 'stealth Check', '15 + 0 = 15'],
        ['Stats', 'Strength Check', '15 + 4 = 19'],
        ['Stats', 'Initiative', '15 + 5 = 20'],
      ];
      let count = 0;
      const check = async (sum: string) => {
        count++;
        await expect(breakdowns(page)).toHaveCount(count);
        await expect(breakdowns(page).first()).toHaveText(`${sum} (advantage: 15 over 9)`);
        await expect(mode(page, 'Normal')).toHaveAttribute('aria-pressed', 'true');
        await expect(mode(page, 'Advantage')).toHaveAttribute('aria-pressed', 'false');
      };
      for (const [section, name, sum] of rolls) {
        await open(page, section);
        await mode(page, 'Advantage').click();
        await force(page, [9, 15]);
        await roll(page, name).click();
        await check(sum);
      }
      await open(page, 'Actions');
      await shown(page, /^Fire Bolt/).click();
      await mode(page, 'Advantage').click();
      await force(page, [9, 15]);
      await shown(page, /^Attack \+6/).click();
      await check('15 + 6 = 21');

      // The next roll uses one die.
      await force(page, [9]);
      await roll(page, 'Longsword Attack').click();
      await expect(breakdowns(page).first()).toHaveText('9 + 7 = 16');
    });

    test('other rolls neither use the setting nor reset it', async ({ page }) => {
      await openWithDice(page);
      await mode(page, 'Disadvantage').click();
      await shown(page, 'Spend a hit die').click();
      await open(page, 'Actions');
      await roll(page, 'Longsword Damage').click();
      await open(page, 'Spells');
      await shown(page, /^Cure Wounds/).click();
      await shown(page, /^Heal 1d8/).click();
      await open(page, 'Rolls');
      await page.getByLabel('Custom roll').fill('d20');
      await shown(page, 'Roll').click();
      await expect(breakdowns(page)).toHaveCount(4);
      await expect(history(page)).not.toContainText('disadvantage');
      await expect(mode(page, 'Disadvantage')).toHaveAttribute('aria-pressed', 'true');

      await open(page, 'Actions');
      await force(page, [9, 15]);
      await roll(page, 'Longsword Attack').click();
      await expect(breakdowns(page).first()).toHaveText('9 + 7 = 16 (disadvantage: 9 over 15)');
    });

    test('the setting can be taken back, and a reload resets it', async ({ page }) => {
      await openWithDice(page);
      await mode(page, 'Advantage').click();
      await mode(page, 'Normal').click();
      await force(page, [9]);
      await roll(page, 'Initiative').click();
      await expect(breakdowns(page).first()).toHaveText('9 + 5 = 14');
      await mode(page, 'Advantage').click();
      await page.reload({ waitUntil: 'networkidle' });
      await expect(mode(page, 'Normal')).toHaveAttribute('aria-pressed', 'true');
    });

    test('the setting is always in view, except while editing', async ({ page }) => {
      await openWithDice(page);
      for (const section of SECTIONS) {
        await open(page, section);
        await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
        await expect(mode(page, 'Advantage'), section).toBeInViewport({ ratio: 1 });
      }
      await page.evaluate(() => window.scrollTo(0, 0));
      await edit(page);
      await expect(bar(page)).toHaveCount(0);
    });

    test('a double click makes two rolls, and only the first has advantage', async ({ page }) => {
      await openWithDice(page);
      await mode(page, 'Advantage').click();
      await roll(page, 'Initiative').dblclick();
      await expect(breakdowns(page)).toHaveCount(2);
      await expect(breakdowns(page).first()).not.toContainText('advantage');
      await expect(breakdowns(page).last()).toContainText('advantage');
    });

    test('a natural 20 stands out and turns on that attack only', async ({ page }) => {
      await openWithDice(page);
      await open(page, 'Actions');
      await force(page, [20]);
      await roll(page, 'Longsword Attack').click();
      await expect(history(page).getByText('Natural 20', { exact: true })).toHaveCount(1);
      await expect(announced(page)).toHaveCount(1);
      await expect(announced(page)).toContainText('20 + 7 = 27 (natural 20)');
      await expect(announced(page)).toContainText('Crit on for Longsword');
      await expect(crit(page, 'Longsword')).toBeChecked();
      await expect(crit(page, 'Longbow')).not.toBeChecked();
      await expect(crit(page, 'Breath Weapon')).toHaveCount(0);

      await force(page, [5, 3], 8);
      await roll(page, 'Longsword Damage').click();
      await expect(breakdowns(page).first()).toHaveText('[5 + 3] + 4 = 12');
      await expect(history(page)).toContainText('Longsword (Crit damage)');
      await expect(crit(page, 'Longsword')).toBeChecked();

      await force(page, [1]);
      await roll(page, 'Longbow Attack').click();
      await expect(history(page).getByText('Natural 1', { exact: true })).toHaveCount(1);
      await expect(announced(page)).toContainText('Crit off');
      await expect(crit(page, 'Longsword')).not.toBeChecked();
      await force(page, [5], 8);
      await roll(page, 'Longsword Damage').click();
      await expect(breakdowns(page).first()).toHaveText('[5] + 4 = 9');
    });

    test('a smite as a crit doubles its dice for one slot', async ({ page }) => {
      await openWithDice(page);
      await open(page, 'Actions');
      await crit(page, 'Longsword').click();
      await shown(page, 'Divine Smite').click();
      await force(page, [1, 2, 3, 4, 5, 6], 8);
      await shown(page, '2nd level (6d8) · 2 left').click();
      await expect(breakdowns(page).first()).toHaveText('[1 + 2 + 3 + 4 + 5 + 6] = 21');
      await expect(crit(page, 'Longsword')).toBeChecked();
      await shown(page, 'Divine Smite').click();
      await expect(shown(page, '2nd level (6d8) · 1 left')).toBeVisible();
      await crit(page, 'Longsword').click();
      await expect(shown(page, '2nd level (3d8) · 1 left')).toBeVisible();
    });

    test('a spell attack has a Crit switch too', async ({ page }) => {
      await openWithDice(page);
      await open(page, 'Actions');
      await shown(page, /^Fire Bolt/).click();
      await force(page, [20]);
      await shown(page, /^Attack \+6/).click();
      await expect(crit(page, 'Fire Bolt')).toBeChecked();
      await force(page, [1, 2, 3, 4], 10);
      await shown(page, /^Damage 2d10/).click();
      await expect(breakdowns(page).first()).toHaveText('[1 + 2 + 3 + 4] = 10');
    });

    test('a Crit switch outlasts saved edits, and nothing that moves attacks', async ({ page }) => {
      await openWithDice(page);
      await open(page, 'Actions');
      const turnOn = async () => {
        await crit(page, 'Longbow').click();
        await expect(crit(page, 'Longbow')).toBeChecked();
      };
      await turnOn();
      await edit(page);
      await shown(page, 'Save').first().click();
      await expect(crit(page, 'Longbow')).toBeChecked();

      await edit(page);
      await shown(page, 'Cancel').first().click();
      await expect(crit(page, 'Longbow')).not.toBeChecked();

      await turnOn();
      await edit(page);
      await shown(page, 'Delete Longsword').click();
      await shown(page, 'Save').first().click();
      await expect(crit(page, 'Longbow')).not.toBeChecked();

      await turnOn();
      await page.reload({ waitUntil: 'networkidle' });
      await open(page, 'Actions');
      await expect(crit(page, 'Longbow')).not.toBeChecked();
    });

    const ROWS: [SectionName, string][] = [
      ['Stats', 'Roll Strength Check, +4'],
      ['Stats', 'Roll Wisdom Save, +5, proficient'],
      ['Stats', 'Roll Strength Save, +4'],
      ['Stats', 'Roll stealth Check, +0'],
      ['Stats', 'Roll Initiative, +5'],
      ['Actions', 'Roll Longsword Attack, +7 to hit'],
      ['Actions', 'Roll Longsword Damage, 1d8 + 4 slashing'],
    ];

    test('the whole row rolls, once for each click', async ({ page }) => {
      await openWithDice(page);
      let count = 0;
      for (const [section, name] of ROWS) {
        await open(page, section);
        const row = shown(page, name);
        await row.scrollIntoViewIfNeeded();
        const { width, height } = (await row.boundingBox())!;
        // The name, the gap, the number and the icon
        for (const x of [6, width / 2, width * 0.8, width - 6]) {
          await closeResult(page);
          await row.click({ position: { x, y: height / 2 } });
          await expect(breakdowns(page), name).toHaveCount(++count);
        }
      }
    });

    test('each row is one keyboard stop that Enter and Space use', async ({ page }) => {
      await openWithDice(page);
      let count = 0;
      for (const [section, name] of ROWS) {
        await open(page, section);
        const row = shown(page, name);
        await expect(row.locator('button, a, input, [tabindex]')).toHaveCount(0);
        // Arrive with the keyboard, so that the focus ring shows.
        await row.focus();
        await page.keyboard.press('Shift+Tab');
        await page.keyboard.press('Tab');
        await expect(row).toBeFocused();
        expect(
          await row.evaluate((el) => parseFloat(getComputedStyle(el).outlineWidth)),
        ).toBeGreaterThanOrEqual(2);
        await expect(row).not.toHaveCSS('outline-style', 'none');
        for (const key of ['Enter', 'Space']) {
          await page.keyboard.press(key);
          await expect(breakdowns(page), `${name} with ${key}`).toHaveCount(++count);
        }
      }
    });

    test('proficiency is a checkbox only while editing', async ({ page }) => {
      await openWithDice(page);
      await expect(page.getByRole('checkbox')).toHaveCount(0);
      await edit(page);
      await expect(page.getByRole('button', { name: /^Roll ./ })).toHaveCount(0);
      const stealth = page.getByRole('checkbox', { name: 'stealth' });
      await stealth.check();
      await shown(page, 'Save').first().click();
      await expect(shown(page, 'Roll stealth Check, +3, proficient')).toBeVisible();
      await expect(breakdowns(page)).toHaveCount(0);
    });
  });
}

test.describe('on a phone', () => {
  test.use({ viewport: SIZES.phone, hasTouch: true });

  test('scrolling with a finger on a row rolls nothing', async ({ page }) => {
    await openWithDice(page);
    const row = shown(page, 'Roll stealth Check, +0');
    await row.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    const before = await page.evaluate(() => window.scrollY);
    const box = (await row.boundingBox())!;
    const client = await page.context().newCDPSession(page);
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    for (let moved = 15; moved <= 150; moved += 15) {
      await client.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ x, y: y + moved }],
      });
    }
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThan(before - 50);
    await expect(breakdowns(page)).toHaveCount(0);
  });
});

test('a roll is shared once, as the player sees it', async ({ page }) => {
  await openWithDice(page);
  const posted: Record<string, unknown>[] = [];
  page.on('request', (request) => {
    if (request.method() === 'POST') posted.push(request.postDataJSON());
  });
  await mode(page, 'Advantage').click();
  await force(page, [6, 20]);
  await shown(page, 'Roll Longsword Attack, +7 to hit').click();
  await force(page, [5, 3], 8);
  await shown(page, 'Roll Longsword Damage, 1d8 + 4 slashing').click();
  await expect(breakdowns(page)).toHaveCount(2);
  await expect.poll(() => posted).toHaveLength(2);
  expect(posted[0]).toMatchObject({
    characterName: hero.characterName,
    name: 'Longsword (To Hit)',
    rolls: [6, 20],
    total: 27,
    breakdown: '20 + 7 = 27 (natural 20; advantage: 20 over 6)',
    natural: 20,
  });
  expect(posted[1]).toMatchObject({
    name: 'Longsword (Crit damage)',
    total: 12,
    breakdown: '[5 + 3] + 4 = 12',
  });
  for (const [i, { breakdown }] of posted.entries()) {
    await expect(breakdowns(page).nth(1 - i)).toHaveText(String(breakdown));
  }
});

test("other players' rolls are marked only when they say so", async ({ page }) => {
  const shared = (id: string, extra: object) => ({
    id,
    characterName: 'Grog',
    type: 'attack',
    name: `Greataxe ${id}`,
    formula: 'd20+7',
    rolls: [20],
    modifier: 7,
    total: 27,
    breakdown: '20 + 7 = 27',
    timestamp: new Date().toISOString(),
    ...extra,
  });
  await openWithDice(page, hero, [
    shared('new', { natural: 20 }),
    shared('old', {}),
    shared('odd', { natural: 7 }),
  ]);
  await expect(breakdowns(page)).toHaveCount(3);
  await expect(history(page).getByText(/^Natural/)).toHaveCount(1);
  await expect(history(page)).not.toContainText('Natural 7');
});
