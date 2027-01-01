import { expect, test, type Page } from '@playwright/test';
import { sampleCaster } from '../fixtures/sampleCaster';
import { samplePaladin } from '../fixtures/samplePaladin';
import { sampleCharacter } from '../fixtures/sampleCharacter';
import type { CharacterData } from '~/types/character';
import {
  bar,
  expectNoOverflow,
  goTo,
  openSheet,
  overflowing,
  PHONE,
  SECTIONS,
  smallControls,
} from './helpers';

const CHARACTERS = { ranger: sampleCharacter, caster: sampleCaster };

for (const [name, character] of Object.entries(CHARACTERS)) {
  for (const width of [320, 360, 390, 768, 1024]) {
    for (const mode of ['view', 'edit'] as const) {
      test(`${name} fits ${width}px in ${mode} mode`, async ({ page }) => {
        await page.setViewportSize({ width, height: 844 });
        await openSheet(page, character);
        const phone = width < 640;
        if (mode === 'edit') {
          if (phone) await page.getByRole('button', { name: 'Menu' }).click();
          await page.getByRole('button', { name: 'Edit', exact: true }).click();
        }
        const problems: Record<string, string[]> = {};
        for (const section of SECTIONS) {
          if (phone) await goTo(page, section);
          else if (section === 'Stats' || section === 'Rolls') continue;
          else await page.getByRole('button', { name: section, exact: true }).click();
          const found = await overflowing(page);
          if (found.length) problems[section] = found;
        }
        expect(problems).toEqual({});
      });
    }
  }
}

test('opened spells and features fit the narrowest phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await openSheet(page, sampleCaster);
  await goTo(page, 'Spells');
  await page.getByRole('button', { name: /Otherworldly Emanation 1 / }).click();
  await expect(page.getByRole('button', { name: 'Damage 8d6 fire' })).toBeVisible();
  await expectNoOverflow(page);
  await goTo(page, 'Features');
  await page.getByRole('button', { name: /Feature 1:/ }).click();
  await expectNoOverflow(page);
});

test('everything that opens over the sheet fits the narrowest phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await openSheet(page, sampleCaster);
  await page.getByRole('button', { name: 'Roll Initiative' }).filter({ visible: true }).click();
  await expect(page.getByRole('status').getByRole('button')).toBeVisible();
  await expectNoOverflow(page);
  for (const name of ['Menu', 'More', /^Hit points/]) {
    await page.getByRole('button', { name }).click();
    await expectNoOverflow(page);
    await page.keyboard.press('Escape');
  }
});

test.describe('with touch', () => {
  test.use({ hasTouch: true });

  for (const width of [320, 360, 1440]) {
    test(`attacks with crits on, and the longest result, fit ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 740 });
      await openSheet(page, {
        ...samplePaladin,
        attacks: [
          ...samplePaladin.attacks,
          {
            name: 'Moonbrand of the Seventh Silver Dawn',
            atkBonus: '+7',
            damage: '2d6 + 4 radiant',
          },
        ],
      });
      if (width < 640) await goTo(page, 'Actions');
      for (const crit of await page.getByRole('switch').all()) await crit.click();
      await page.getByRole('button', { name: 'Divine Smite' }).first().click();
      await expect(page.getByRole('button', { name: /^2nd level \(6d8\)/ })).toBeVisible();
      expect(await smallControls(page)).toEqual([]);
      // Wider screens open the choices over the page, so close them there.
      if (width >= 640) await page.getByRole('button', { name: 'Divine Smite' }).first().click();
      await expectNoOverflow(page);

      await page.getByRole('switch', { name: /^Moonbrand/ }).click();
      await page.evaluate(() => (Math.random = () => 0.99));
      await page.getByRole('button', { name: 'Advantage', exact: true }).click();
      await page.getByRole('button', { name: /^Roll Moonbrand .* Attack/ }).click();
      await expect(page.getByRole('status')).toContainText('Crit on for Moonbrand');
      await expect(page.getByText('(natural 20; advantage: 20 over 20)').first()).toBeAttached();
      await expectNoOverflow(page);
    });
  }
});

// The second font is wide, and is what some systems show when the app's own font can't load.
for (const font of ['Inter', 'DejaVu Sans']) {
  test(`twice the text size still fits in ${font}`, async ({ page }) => {
    await page.setViewportSize(PHONE);
    await openSheet(page, sampleCharacter);
    await page.addStyleTag({
      content: `html { font-size: 200% } * { font-family: '${font}', sans-serif !important }`,
    });
    for (const section of SECTIONS) {
      await goTo(page, section);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
        section,
      ).toBeLessThanOrEqual(PHONE.width);
    }
  });
}

test.describe('on a phone', () => {
  test.use({ viewport: PHONE });

  test('the vital numbers show on opening, and stay while scrolling', async ({ page }) => {
    await openSheet(page, sampleCaster);
    const vitals = [
      page.getByRole('button', { name: 'Hit points 104 of 127, 5 temporary. Change' }),
      page.getByText('18', { exact: true }).filter({ visible: true }),
      page.getByRole('button', { name: 'Roll Initiative' }).filter({ visible: true }),
    ];
    await expect(page.getByRole('heading', { level: 1 })).toBeInViewport();
    for (const item of vitals) await expect(item.first()).toBeInViewport({ ratio: 1 });

    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    for (const item of vitals) await expect(item.first()).toBeInViewport({ ratio: 1 });
    await expect(bar(page)).toBeInViewport({ ratio: 1 });
  });

  test('nothing hides behind the bar at the end of a section', async ({ page }) => {
    await openSheet(page, sampleCaster);
    await goTo(page, 'Spells');
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    const last = await page.getByText('Circumstantial Rearrangement 45').boundingBox();
    const nav = await bar(page).boundingBox();
    expect(last!.y + last!.height).toBeLessThan(nav!.y);
  });

  test('the bar marks the open section, and More closes on Escape', async ({ page }) => {
    await openSheet(page, sampleCharacter);
    const current = bar(page).locator('[aria-current=page]');
    await expect(current).toHaveText('Stats');
    await goTo(page, 'Spells');
    await expect(current).toHaveText('Spells');
    await goTo(page, 'Features');
    await expect(current).toHaveText('More');
    await bar(page).getByRole('button', { name: 'More' }).click();
    await expect(bar(page).getByRole('button', { name: 'Inventory' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(bar(page).getByRole('button', { name: 'Inventory' })).toBeHidden();
  });

  test('a new section starts at its top, and a spell level can be jumped to', async ({ page }) => {
    await openSheet(page, sampleCaster);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await goTo(page, 'Spells');
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    await page
      .getByRole('group', { name: 'Jump to spell level' })
      .getByRole('button', { name: '7th' })
      .click();
    const heading = page.getByText('7th Level', { exact: true });
    await expect(heading).toBeInViewport();
    // Not hidden behind the pinned strip and the advantage setting.
    const pinned = (await page.getByRole('group', { name: 'Next d20 roll' }).boundingBox())!;
    expect((await heading.boundingBox())!.y).toBeGreaterThan(pinned.y + pinned.height);
  });

  test('turning the phone keeps the section', async ({ page }) => {
    await openSheet(page, sampleCaster);
    await goTo(page, 'Inventory');
    await page.setViewportSize({ width: 844, height: 390 });
    await expect(page.getByRole('heading', { name: 'Inventory & Currency' })).toBeVisible();
    await expectNoOverflow(page);
    await page.setViewportSize(PHONE);
    await expect(page.getByRole('heading', { name: 'Inventory & Currency' })).toBeVisible();
  });
});

test('desktop keeps its four columns in order', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openSheet(page, sampleCharacter);
  const columns = [
    page.getByText('Strength', { exact: true }).filter({ visible: true }),
    page.getByText('Intelligence', { exact: true }).filter({ visible: true }),
    page.getByRole('heading', { name: 'Weapons & Attacks' }),
    page.getByRole('heading', { name: 'Roll History' }),
  ];
  const boxes = await Promise.all(columns.map((c) => c.boundingBox()));
  const x = boxes.map((b) => b!.x);
  expect(x).toEqual([...x].sort((a, b) => a - b));
  expect(new Set(x.map(Math.round)).size).toBe(4);
  for (const b of boxes) expect(b!.y).toBeLessThan(500);
  await expect(bar(page)).toBeHidden();
});

const downed: CharacterData = {
  ...sampleCaster,
  currentHitPoints: '0',
  temporaryHitPoints: '0',
  deathSaves: { successes: 2, failures: 1 },
  exhaustion: 2,
  conditions: ['incapacitated', 'unconscious', 'poisoned'],
  inspiration: true,
};

test.describe('status', () => {
  test.use({ hasTouch: true });

  for (const width of [320, 360, 390, 768, 1024, 1440]) {
    test(`dying with conditions fits ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 667 });
      await openSheet(page, downed);
      const check = async () => {
        expect(await smallControls(page)).toEqual([]);
        await expectNoOverflow(page);
      };
      // Something to undo, and the crit switch.
      if (width < 1280) await page.getByRole('button', { name: /^Hit points/ }).click();
      await page.getByRole('switch', { name: 'Damage is a crit' }).click();
      await page.getByRole('spinbutton', { name: /^Amount/ }).fill('5');
      await check();
      await page.getByRole('button', { name: 'Damage', exact: true }).click();
      await expect(page.getByRole('button', { name: 'Undo 5 crit damage' })).toBeVisible();
      await expect(page.getByRole('button', { name: /^Dead/ })).toBeVisible();
      await check();
      for (const [opener, panel] of [
        [/^Dead/, 'Death saves'],
        [/^Conditions: /, 'Conditions'],
      ] as const) {
        await page.getByRole('button', { name: opener }).click();
        await expect(page.getByRole('group', { name: panel, exact: true })).toBeInViewport();
        await check();
        await page.keyboard.press('Escape');
      }
      await page.getByRole('button', { name: 'Undo 5 crit damage' }).click();
      await page.getByRole('button', { name: /^Unconscious, dying/ }).click();
      await check();
    });
  }

  test('the outright death reason fits the narrowest phone', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await openSheet(page, {
      ...downed,
      deathSaves: { successes: 0, failures: 0, outright: true },
    });
    await expect(page.getByText('the damage left over reached the HP maximum')).toBeVisible();
    await expectNoOverflow(page);
  });

  test('a spell level clears the pinned area while dying', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await openSheet(page, downed);
    // Some fonts wrap more, which makes the pinned area taller.
    await page.addStyleTag({ content: '[aria-label="Status"] { padding-bottom: 40px }' });
    await goTo(page, 'Spells');
    await page.getByLabel('Jump to spell level').getByRole('button', { name: '7th' }).click();
    const pinned = page.locator('[data-pinned]');
    const heading = page.getByText('7th Level', { exact: true });
    // Just below, so that this can't pass before the page has scrolled.
    await expect(async () => {
      const bar = (await pinned.boundingBox())!;
      const gap = (await heading.boundingBox())!.y - (bar.y + bar.height);
      expect(gap).toBeGreaterThanOrEqual(0);
      expect(gap).toBeLessThan(40);
    }).toPass({ timeout: 3000 });
  });
});

const LONG_NAME = 'Otherworldly Emanation of the Seventh Silver Dawn';
const concentrating: CharacterData = {
  ...sampleCaster,
  spells: sampleCaster.spells.map((spell, i) => (i === 0 ? { ...spell, name: LONG_NAME } : spell)),
  temporaryHitPoints: '0',
  concentratingOn: { spell: LONG_NAME, level: 3, saves: [30] },
  exhaustion: 2,
  conditions: ['stunned', 'poisoned'],
  inspiration: true,
};

test.describe('concentrating', () => {
  test.use({ hasTouch: true });

  for (const width of [320, 360, 390, 768, 1024, 1440]) {
    test(`with a save due and a condition fits ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 667 });
      await openSheet(page, concentrating);
      const check = async () => {
        expect(await smallControls(page)).toEqual([]);
        await expectNoOverflow(page);
      };
      // Something to undo, and a second save.
      if (width < 1280) await page.getByRole('button', { name: /^Hit points/ }).click();
      await page.getByRole('spinbutton', { name: /^Amount/ }).fill('5');
      await page.getByRole('button', { name: 'Damage', exact: true }).click();
      await expect(page.getByRole('button', { name: 'Undo 5 damage' })).toBeVisible();
      await check();
      await page.getByRole('button', { name: /^Concentrating on / }).click();
      const panel = page.getByRole('group', { name: 'Concentration', exact: true });
      await expect(panel).toBeInViewport();
      await check();
      await page.keyboard.press('Escape');

      if (width < 640) await goTo(page, 'Spells');
      else await page.getByRole('button', { name: 'Spells', exact: true }).click();
      await page.getByRole('button', { name: new RegExp(`^${LONG_NAME}`) }).click();
      await page.getByRole('button', { name: `Cast ${LONG_NAME}` }).click();
      await expect(page.getByRole('group', { name: `Cast ${LONG_NAME} with` })).toBeVisible();
      await check();
    });
  }
});

const SAVES = ['Strength', 'Dexterity', 'Constitution', 'Intelligence', 'Wisdom', 'Charisma'];
const withSaves = (names: string[]): CharacterData => ({
  ...sampleCharacter,
  savingThrows: Object.fromEntries(
    names.map((name) => [name.toLowerCase(), { proficient: name === 'Wisdom', value: '+4' }]),
  ),
});

test.describe('saving throws', () => {
  const saves = (page: Page) =>
    page.getByRole('button', { name: /^Roll \w+ Save, / }).filter({ visible: true });
  const card = (page: Page) => page.getByRole('heading', { name: 'Saving Throws' });

  test('all six show on a small phone without scrolling', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await openSheet(page, withSaves(SAVES));
    await goTo(page, 'Stats');
    await expect(saves(page)).toHaveCount(6);
    const pinned = (await page.getByRole('group', { name: 'Next d20 roll' }).boundingBox())!;
    const nav = (await bar(page).boundingBox())!;
    for (const [i, name] of SAVES.entries()) {
      const save = saves(page).nth(i);
      const label = `Roll ${name} Save, +4${name === 'Wisdom' ? ', proficient' : ''}`;
      await expect(save).toHaveAccessibleName(label);
      const box = (await save.boundingBox())!;
      expect(box.y, name).toBeGreaterThanOrEqual(pinned.y + pinned.height);
      expect(box.y + box.height, name).toBeLessThanOrEqual(nav.y);
    }
    expect(await page.evaluate(() => window.scrollY)).toBe(0);

    // The result leaves all of them in place and free to tap.
    const wisdom = (await saves(page).nth(4).boundingBox())!;
    for (const i of [0, 1, 2, 3, 4, 5]) await saves(page).nth(i).click({ timeout: 1000 });
    await expect(page.getByRole('status').getByRole('button')).toBeInViewport({ ratio: 1 });
    expect(await saves(page).nth(4).boundingBox()).toEqual(wisdom);
  });

  test('all six still show while dying with conditions', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await openSheet(page, {
      ...withSaves(SAVES),
      currentHitPoints: '0',
      deathSaves: { successes: 1, failures: 2 },
      exhaustion: 2,
      conditions: ['incapacitated', 'unconscious', 'poisoned'],
    });
    await goTo(page, 'Stats');
    await expect(saves(page)).toHaveCount(6);
    const nav = (await bar(page).boundingBox())!;
    for (const save of await saves(page).all()) {
      const box = (await save.boundingBox())!;
      expect(box.y + box.height).toBeLessThanOrEqual(nav.y);
    }
  });

  test('all six still show while concentrating with a save due', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    const { concentratingOn, exhaustion, conditions } = concentrating;
    await openSheet(page, { ...withSaves(SAVES), concentratingOn, exhaustion, conditions });
    for (const section of SECTIONS) {
      await goTo(page, section);
      for (const name of [/^Concentrating on /, 'Roll concentration save, DC 15']) {
        await expect(page.getByRole('button', { name })).toBeInViewport({ ratio: 1 });
      }
    }
    await goTo(page, 'Stats');
    await expect(saves(page)).toHaveCount(6);
    const nav = (await bar(page).boundingBox())!;
    for (const save of await saves(page).all()) {
      const box = (await save.boundingBox())!;
      expect(box.y + box.height).toBeLessThanOrEqual(nav.y);
    }
  });

  test('stay with their ability on wider screens and while editing', async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 900 });
    await openSheet(page, withSaves(SAVES));
    for (const width of [768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await expect(card(page)).toBeHidden();
      await expect(saves(page)).toHaveCount(6);
    }
    await page.setViewportSize({ width: 375, height: 667 });
    await expect(card(page)).toBeVisible();
    await page.getByRole('button', { name: 'Menu' }).click();
    await page.getByRole('button', { name: 'Edit', exact: true }).click();
    await expect(card(page)).toBeHidden();
    await expect(page.getByLabel('Wisdom save bonus or penalty')).toBeVisible();
  });

  test('that a file leaves out are skipped', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await openSheet(page, withSaves(SAVES.slice(0, 4)));
    await expect(saves(page)).toHaveCount(4);
  });
});
