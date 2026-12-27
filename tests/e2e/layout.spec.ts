import { expect, test } from '@playwright/test';
import { sampleCaster } from '../fixtures/sampleCaster';
import { sampleCharacter } from '../fixtures/sampleCharacter';
import { bar, expectNoOverflow, goTo, openSheet, overflowing, PHONE, SECTIONS } from './helpers';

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
    // Not hidden behind the pinned strip.
    expect((await heading.boundingBox())!.y).toBeGreaterThan(56);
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
    page.getByText('Strength', { exact: true }),
    page.getByText('Intelligence', { exact: true }),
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
