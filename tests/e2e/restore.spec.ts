import { expect, test, type Page } from '@playwright/test';
import { sampleCaster } from '../fixtures/sampleCaster';
import { sampleCharacter } from '../fixtures/sampleCharacter';
import { goTo, importCharacter, jsonFile, mockNetwork, openSheet, PHONE } from './helpers';

test.use({ viewport: PHONE });

const KEY = 'dnd-creator:last-character';
const hp = (page: Page) => page.getByRole('button', { name: /^Hit points/ });
const title = (page: Page) => page.getByRole('heading', { level: 1 });

async function damage(page: Page, amount: number) {
  await hp(page).click();
  await page.getByLabel('Amount', { exact: true }).fill(String(amount));
  await page.getByRole('button', { name: 'Damage', exact: true }).click();
}

const edit = async (page: Page) => {
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
};
const back = async (page: Page) => {
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('button', { name: 'Back to generator' }).click();
};

test('20 changes survive 20 reloads', async ({ page }) => {
  await openSheet(page, sampleCharacter);
  for (let left = 27; left >= 8; left--) {
    await damage(page, 1);
    await page.reload();
    await expect(hp(page)).toHaveAccessibleName(`Hit points ${left} of 28. Change`);
  }
});

test('a reload drops unsaved edits but keeps a slot used while editing', async ({ page }) => {
  await openSheet(page, sampleCaster);
  await damage(page, 10);
  await edit(page);
  await page.getByLabel('Character Name').fill('Half-typed');
  await goTo(page, 'Spells');
  await page.getByRole('button', { name: 'Use a 1st level slot' }).click();
  await page.reload();
  await expect(title(page)).toHaveText(sampleCaster.characterName);
  await expect(hp(page)).toHaveAccessibleName('Hit points 99 of 127. Change');
  await goTo(page, 'Spells');
  await expect(page.getByRole('button', { name: 'Restore a 1st level slot' })).toBeEnabled();
});

test('Cancel undoes the edits only; Save keeps them', async ({ page }) => {
  await openSheet(page, sampleCaster);
  await damage(page, 10);
  await edit(page);
  await page.getByLabel('Character Name').fill('Half-typed');
  await goTo(page, 'Spells');
  await page.getByRole('button', { name: 'Use a 1st level slot' }).click();
  await page.getByRole('button', { name: 'Cancel' }).filter({ visible: true }).click();
  await expect(title(page)).toHaveText(sampleCaster.characterName);
  await expect(hp(page)).toHaveAccessibleName('Hit points 99 of 127. Change');
  await expect(page.getByRole('button', { name: 'Restore a 1st level slot' })).toBeEnabled();

  await edit(page);
  await page.getByLabel('Character Name').fill('Bart');
  await page.getByRole('button', { name: 'Save' }).filter({ visible: true }).click();
  await page.reload();
  await expect(title(page)).toHaveText('Bart');
});

test('the character can be reopened from the generator', async ({ page }) => {
  await openSheet(page, sampleCharacter);
  await damage(page, 5);
  await back(page);
  const reopen = page.getByRole('button', { name: 'Reopen Smoke Test' });
  await expect(reopen).toBeVisible();
  await page.reload();
  await reopen.click();
  await expect(hp(page)).toHaveAccessibleName('Hit points 23 of 28. Change');
  await page.reload();
  await expect(title(page)).toHaveText('Smoke Test');
});

test('an import, from either page, becomes the kept character', async ({ page }) => {
  await openSheet(page, sampleCharacter);
  await page
    .locator('input[type=file]')
    .setInputFiles(jsonFile({ ...sampleCharacter, characterName: 'From the sheet' }));
  await expect(title(page)).toHaveText('From the sheet');
  await page.reload();
  await expect(title(page)).toHaveText('From the sheet');
  await back(page);
  await importCharacter(page, { ...sampleCharacter, characterName: 'From the generator' });
  await page.reload();
  await expect(title(page)).toHaveText('From the generator');
});

test('of two tabs, the one changed last is kept', async ({ page, context }) => {
  await openSheet(page, sampleCharacter);
  const other = await context.newPage();
  await mockNetwork(other);
  await other.goto('/', { waitUntil: 'networkidle' });
  await importCharacter(other, { ...sampleCharacter, characterName: 'Second' });
  // Opening tabs, sections and menus changes nothing.
  await goTo(page, 'Spells');
  await other.reload();
  await expect(title(other)).toHaveText('Second');
  await damage(page, 1);
  await other.reload();
  await expect(title(other)).toHaveText('Smoke Test');
});

test('a damaged character is reported and left in place', async ({ page }) => {
  await mockNetwork(page);
  await page.addInitScript((key) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, '{"version":1,"char');
  }, KEY);
  await page.goto('/', { waitUntil: 'networkidle' });
  await expect(page.getByRole('alert')).toContainText("couldn't be read");
  expect(await page.evaluate((key) => localStorage.getItem(key), KEY)).toContain('"char');
  await page.getByRole('button', { name: 'Dismiss' }).click();
  await expect(page.getByRole('alert')).toBeHidden();
  await importCharacter(page, sampleCharacter);
});

test('blocked storage is reported once, and the sheet still works', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('blocked', 'SecurityError');
      },
    });
  });
  await openSheet(page, sampleCharacter);
  const warning = page.getByRole('alert').filter({ hasText: "isn't saving your character" });
  await expect(warning).toBeVisible();
  await page.getByRole('button', { name: 'Dismiss' }).click();
  await damage(page, 3);
  await expect(hp(page)).toHaveAccessibleName('Hit points 25 of 28. Change');
  await expect(warning).toBeHidden();
});

test('a stored character that breaks the sheet does not trap the player', async ({ page }) => {
  await mockNetwork(page);
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.evaluate(
    ([key, character]) => {
      localStorage.setItem(key, JSON.stringify({ version: 1, character }));
      localStorage.setItem('dnd-creator:last-view', 'sheet');
    },
    [KEY, { ...sampleCharacter, characterName: 'Broken', race: { no: 'text' } }] as const,
  );
  await page.reload();
  await expect(page.getByText('An unexpected error occurred.')).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'D&D Character Generator' })).toBeVisible();
});

test('the API key is never stored', async ({ page }) => {
  await mockNetwork(page);
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.getByLabel(/OpenRouter API Key/).fill('sk-or-v1-secret');
  await importCharacter(page, sampleCharacter);
  const stored = await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }));
  expect(stored).toContain('Smoke Test');
  expect(stored).not.toContain('sk-or');
});
