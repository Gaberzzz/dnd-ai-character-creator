import { expect, test } from '@playwright/test';
import { sampleCharacter } from '../fixtures/sampleCharacter';
import { goTo, importCharacter, mockNetwork, openSheet, PHONE, SECTIONS } from './helpers';

const ROLLS = [
  ['Stats', 'Roll stealth Check', 'stealth'],
  ['Stats', 'Roll Dexterity Save', 'dexterity'],
  ['Actions', 'Roll Longbow Attack', 'Longbow'],
] as const;

test.describe('on a phone', () => {
  test.use({ viewport: PHONE, hasTouch: true });

  test('every roll button can be seen', async ({ page }) => {
    await openSheet(page, sampleCharacter);
    let seen = 0;
    for (const section of ['Stats', 'Actions'] as const) {
      await goTo(page, section);
      const opacities = await page
        .locator('button[aria-label^="Roll "]')
        .filter({ visible: true })
        .evaluateAll((els) => els.map((el) => Number(getComputedStyle(el).opacity)));
      expect(Math.min(...opacities)).toBeGreaterThan(0.5);
      seen += opacities.length;
    }
    // Initiative is pinned, so it counts in both sections: 6 abilities, 2 saves, 1 skill,
    // an attack and its damage, and initiative twice.
    expect(seen).toBe(13);
  });

  for (const section of SECTIONS) {
    test(`a roll takes at most 3 taps from ${section}`, async ({ page }) => {
      await openSheet(page, sampleCharacter);
      const toast = page.getByRole('status');
      for (const [target, button, name] of ROLLS) {
        await goTo(page, section);
        const taps = target === section ? 0 : await goTo(page, target);
        await page.getByRole('button', { name: button }).tap();
        expect(taps + 1).toBeLessThanOrEqual(3);
        await expect(toast).toContainText(new RegExp(name, 'i'));
        await expect(toast).toContainText(/= -?\d+/);
        await expect(toast.getByRole('button')).toBeInViewport({ ratio: 1 });
      }
    });
  }

  test('the result closes on a tap, or by itself', async ({ page }) => {
    await openSheet(page, sampleCharacter);
    await page.clock.install();
    const result = page.getByRole('status').getByRole('button');
    const roll = page.getByRole('button', { name: 'Roll Initiative' }).filter({ visible: true });
    await roll.tap();
    await result.tap();
    await expect(result).toBeHidden();
    await roll.tap();
    await page.clock.runFor(4000);
    await expect(result).toBeVisible();
    // A new roll replaces the result and restarts its time.
    await roll.tap();
    await page.clock.runFor(4000);
    await expect(result).toBeVisible();
    await expect(result).toHaveCount(1);
    await page.clock.runFor(2500);
    await expect(result).toBeHidden();
  });

  test('custom rolls work, and both rolls reach the history', async ({ page }) => {
    await openSheet(page, sampleCharacter);
    await page.getByRole('button', { name: 'Roll Initiative' }).filter({ visible: true }).tap();
    await goTo(page, 'Rolls');
    await page.getByLabel('Custom roll').fill('2d6+3');
    await page.getByRole('button', { name: 'Roll', exact: true }).tap();
    await expect(page.getByRole('status')).toContainText('2d6+3');
    await expect(page.getByText('(2)')).toBeVisible();
  });

  test("another player's roll goes to the history only", async ({ page }) => {
    await mockNetwork(page, [
      {
        id: 'other-1',
        characterName: 'Grog',
        type: 'attack',
        name: 'Greataxe',
        formula: 'd20+7',
        rolls: [12],
        modifier: 7,
        total: 19,
        breakdown: '12 + 7 = 19',
        timestamp: new Date().toISOString(),
      },
    ]);
    await page.goto('/', { waitUntil: 'networkidle' });
    await importCharacter(page, sampleCharacter);
    await goTo(page, 'Rolls');
    await expect(page.getByText('Greataxe')).toBeVisible();
    await expect(page.getByRole('status').getByRole('button')).toHaveCount(0);
  });
});

test('desktop shows which rows roll, without hovering', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openSheet(page, sampleCharacter);
  const row = page.getByRole('button', { name: 'Roll Dexterity Check' });
  await expect(row).toHaveCSS('opacity', '1');
  await expect(row).toHaveCSS('border-style', 'solid');
  await expect(row.locator('svg').last()).toBeVisible();
  await row.click();
  await expect(page.getByText('(1)')).toBeVisible();
});
