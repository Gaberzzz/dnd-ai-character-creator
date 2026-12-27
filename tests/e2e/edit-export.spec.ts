import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { sampleCaster } from '../fixtures/sampleCaster';
import { sampleCharacter } from '../fixtures/sampleCharacter';
import { goTo, jsonFile, openSheet, PHONE, SECTIONS } from './helpers';

test.use({ viewport: PHONE, acceptDownloads: true });

const menu = async (page: Page, item: string) => {
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('button', { name: item, exact: true }).click();
};

test('rename, add a weapon and a spell, save and export', async ({ page }) => {
  await openSheet(page, sampleCharacter);
  await menu(page, 'Edit');
  await page.getByLabel('Character Name').fill('Renamed');
  await goTo(page, 'Actions');
  await page.getByRole('button', { name: '+ Add Weapon' }).click();
  await page.getByLabel('Name of weapon 2').fill('Rapier');
  await goTo(page, 'Spells');
  await page.getByRole('button', { name: '+ Add Spell' }).click();
  await page.getByLabel('Name', { exact: true }).fill('Misty Step');
  await page.getByRole('combobox', { name: 'Level' }).selectOption('2');
  await page.getByRole('button', { name: 'Save' }).filter({ visible: true }).click();
  await expect(page.getByText('Misty Step')).toBeVisible();
  await goTo(page, 'Actions');
  await expect(page.getByText('Rapier')).toBeVisible();

  const jsonDownload = page.waitForEvent('download');
  await menu(page, 'Export JSON');
  const file = await (await jsonDownload).path();
  const exported = JSON.parse(await readFile(file, 'utf8'));
  expect(exported).toMatchObject({
    characterName: 'Renamed',
    attacks: [{ name: 'Longbow' }, { name: 'Rapier' }],
    spells: [{ name: 'Misty Step', level: '2' }],
  });

  const pdfDownload = page.waitForEvent('download');
  await menu(page, 'Export PDF');
  const download = await pdfDownload;
  // A real address, not blob: — Opera on Android doesn't reliably save those.
  expect(download.url()).toMatch(/^http:.*\/api\/pdf\?/);
  expect(download.suggestedFilename()).toBe('Renamed_DnD_Sheet_2024.pdf');
  const pdf = await readFile(await download.path());
  expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');

  await page
    .locator('input[type=file]')
    .setInputFiles(jsonFile({ ...exported, characterName: 'Imported again' }));
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Imported again');
});

test('Save and Cancel stay in reach, and every field has a name', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await openSheet(page, sampleCaster);
  await menu(page, 'Edit');
  await expect(
    page.getByRole('button', { name: 'Save', exact: true }).filter({ visible: true }),
  ).toBeInViewport({ ratio: 1 });
  for (const section of SECTIONS) {
    await goTo(page, section);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    for (const name of ['Save', 'Cancel']) {
      const button = page.getByRole('button', { name, exact: true }).filter({ visible: true });
      await expect(button).toBeInViewport({ ratio: 1 });
    }
  }
  const unnamed = await page.$$eval(
    'input:not([type=file]):not(:disabled), select, textarea',
    (els) =>
      els
        .filter((el) => !el.getAttribute('aria-label') && !(el as HTMLInputElement).labels?.length)
        .map((el) => el.outerHTML.slice(0, 120)),
  );
  expect(unnamed).toEqual([]);
});

test('turning the phone keeps unsaved edits', async ({ page }) => {
  await openSheet(page, sampleCharacter);
  await menu(page, 'Edit');
  await goTo(page, 'Inventory');
  await page.getByLabel('Equipment').fill('A rope');
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(page.getByLabel('Equipment')).toHaveValue('A rope');
  await page.setViewportSize(PHONE);
  await expect(page.getByLabel('Equipment')).toHaveValue('A rope');
});

test('the phone offers everything the desktop header does', async ({ page }) => {
  await openSheet(page, sampleCharacter);
  await page.getByRole('button', { name: 'Menu' }).click();
  for (const name of [
    'Edit',
    'Level Up',
    'Export PDF',
    'Export JSON',
    'Import JSON',
    'Back to generator',
  ]) {
    await expect(page.getByRole('button', { name, exact: true })).toBeVisible();
  }
  await page.getByLabel('PDF edition').filter({ visible: true }).selectOption('original');
  await expect(page.getByRole('button', { name: 'Export PDF' })).toBeVisible();
});

test('Level Up is disabled at level 20', async ({ page }) => {
  await openSheet(page, {
    ...sampleCharacter,
    classes: [{ name: 'Ranger', subclass: '', level: 20 }],
  });
  await page.getByRole('button', { name: 'Menu' }).click();
  await expect(page.getByRole('button', { name: 'Level Up' })).toBeDisabled();
  await expect(page.getByText('Maximum level reached').filter({ visible: true })).toBeVisible();
});

test('proficiencies and attuned items can be edited and are exported', async ({ page }) => {
  await openSheet(page, sampleCharacter);
  await menu(page, 'Edit');
  await goTo(page, 'Background');
  await page.getByLabel('Size').fill('Small');
  await goTo(page, 'Inventory');
  await page.getByLabel('Attuned item 1').fill('Ring of Warmth');
  await goTo(page, 'Features');
  await page.getByLabel('Shields').check();
  await page.getByLabel('Languages').fill('Common, Elvish');
  await page.getByRole('button', { name: 'Save' }).filter({ visible: true }).click();
  await expect(page.getByText('Common, Elvish')).toBeVisible();

  const jsonDownload = page.waitForEvent('download');
  await menu(page, 'Export JSON');
  const exported = JSON.parse(await readFile(await (await jsonDownload).path(), 'utf8'));
  expect(exported).toMatchObject({
    size: 'Small',
    languages: 'Common, Elvish',
    armorTraining: ['shields'],
    attunedItems: ['Ring of Warmth'],
  });
});
