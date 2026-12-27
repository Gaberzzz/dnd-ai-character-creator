import { expect, test } from '@playwright/test';
import { sampleCaster } from '../fixtures/sampleCaster';
import { sampleCharacter } from '../fixtures/sampleCharacter';
import { goTo, openSheet, SECTIONS, smallControls } from './helpers';

test.use({ hasTouch: true });

const CHARACTERS = { ranger: sampleCharacter, caster: sampleCaster };

for (const [name, character] of Object.entries(CHARACTERS)) {
  for (const width of [320, 390, 1440]) {
    for (const mode of ['view', 'edit'] as const) {
      test(`${name}: every control is 44px at ${width}px in ${mode} mode`, async ({ page }) => {
        await page.setViewportSize({ width, height: 844 });
        await openSheet(page, character);
        const phone = width < 640;
        if (mode === 'edit') {
          if (phone) await page.getByRole('button', { name: 'Menu' }).click();
          await page.getByRole('button', { name: 'Edit', exact: true }).click();
        }
        const small: Record<string, string[]> = {};
        for (const section of SECTIONS) {
          if (phone) await goTo(page, section);
          else if (section === 'Stats' || section === 'Rolls') continue;
          else await page.getByRole('button', { name: section, exact: true }).click();
          const found = await smallControls(page);
          if (found.length) small[section] = found;
        }
        expect(small).toEqual({});
      });
    }
  }
}

test('the hit point panel, menus and fields suit touch', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await openSheet(page, sampleCaster);
  await page.getByRole('button', { name: /^Hit points/ }).click();
  expect(await smallControls(page)).toEqual([]);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Menu' }).click();
  expect(await smallControls(page)).toEqual([]);
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  // iPhones zoom in on fields with smaller text.
  const sizes = await page.$$eval('input, select, textarea', (els) =>
    els.map((el) => parseFloat(getComputedStyle(el).fontSize)),
  );
  expect(Math.min(...sizes)).toBeGreaterThanOrEqual(16);
});
