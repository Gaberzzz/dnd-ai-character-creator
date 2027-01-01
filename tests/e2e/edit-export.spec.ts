import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { PDFDocument } from 'pdf-lib';
import { sampleCaster } from '../fixtures/sampleCaster';
import { sampleCharacter, withoutClasses } from '../fixtures/sampleCharacter';
import { samplePaladin } from '../fixtures/samplePaladin';
import { goTo, jsonFile, openSheet, PHONE, SECTIONS } from './helpers';

test.use({ viewport: PHONE, acceptDownloads: true });

const menu = async (page: Page, item: string) => {
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('button', { name: item, exact: true }).click();
};

const exportFile = async (page: Page, item: 'Export JSON' | 'Export PDF') => {
  const download = page.waitForEvent('download');
  await menu(page, item);
  return readFile(await (await download).path());
};

const playStyleBox = (page: Page) => page.getByRole('textbox', { name: 'Play Style' });

const editPlayStyle = async (page: Page, text: string) => {
  await menu(page, 'Edit');
  await goTo(page, 'Actions');
  await playStyleBox(page).fill(text);
  await page.getByRole('button', { name: 'Save', exact: true }).filter({ visible: true }).click();
};

/** Matches the text exactly, line breaks included. */
const expectPlayStyle = async (page: Page, text: string) => {
  await goTo(page, 'Actions');
  const section = page.getByRole('heading', { name: 'Play Style' }).locator('..');
  expect(await section.locator('p').textContent()).toBe(text);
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

test('the play style comes back exactly from either import button', async ({ page }) => {
  const playStyle = 'Hide in the café. 🏹\nThen shoot twice.';
  await openSheet(page, sampleCharacter);
  await editPlayStyle(page, playStyle);
  const file = (await exportFile(page, 'Export JSON')).toString('utf8');
  expect(JSON.parse(file).playStyle).toBe(playStyle);

  await menu(page, 'Back to generator');
  await page.locator('input[type=file]').setInputFiles(jsonFile(sampleCaster));
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(sampleCaster.characterName);
  await expectPlayStyle(page, sampleCaster.playStyle!);

  // From the open sheet, over a character that has another play style.
  await page.locator('input[type=file]').setInputFiles(jsonFile(file));
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(sampleCharacter.characterName);
  await expectPlayStyle(page, playStyle);

  await menu(page, 'Back to generator');
  await page.locator('input[type=file]').setInputFiles(jsonFile(file));
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(sampleCharacter.characterName);
  await expectPlayStyle(page, playStyle);
});

test('the PDF has the play style from an old file, and then the edited one', async ({ page }) => {
  const features = async () => {
    const pdf = await PDFDocument.load(await exportFile(page, 'Export PDF'));
    return pdf.getForm().getTextField('CLASS FEATURES 1').getText();
  };
  const old = { ...withoutClasses(), class: 'Ranger', level: '3', playStyle: 'Shoot from afar.' };
  await openSheet(page, old);
  await expectPlayStyle(page, 'Shoot from afar.');
  expect(await features()).toBe('Play Style: Shoot from afar.\n\nFavored Enemy: Beasts.');

  await editPlayStyle(page, 'Fight up close.');
  expect(await features()).toBe('Play Style: Fight up close.\n\nFavored Enemy: Beasts.');
});

test('an old browser is told when the PDF leaves out the play style', async ({ page }) => {
  await page.addInitScript(() => Reflect.deleteProperty(window, 'CompressionStream'));
  const messages: string[] = [];
  page.on('dialog', async (dialog) => {
    messages.push(dialog.message());
    await dialog.accept();
  });
  const long = {
    ...sampleCharacter,
    features: [{ name: 'Long', description: 'word '.repeat(800), category: 'class' }],
    featuresAndTraits: 'word '.repeat(400),
    equipment: 'word '.repeat(200),
    playStyle: 'word '.repeat(400),
  };
  await openSheet(page, long);
  messages.length = 0;
  const pdf = await PDFDocument.load(await exportFile(page, 'Export PDF'));

  await expect
    .poll(() => messages)
    .toEqual([expect.stringMatching(/^The play style was left out/)]);
  expect(pdf.getPageCount()).toBe(2);
  expect(pdf.getForm().getTextField('CLASS FEATURES 1').getText()).toMatch(/^Long: word/);
});

test('a damaged or missing play style is not shown, and one can be written', async ({ page }) => {
  const heading = page.getByRole('heading', { name: 'Play Style' });
  const title = page.getByRole('heading', { level: 1 });
  await openSheet(page, sampleCaster);
  await goTo(page, 'Actions');
  await expect(heading).toBeVisible();

  await page
    .locator('input[type=file]')
    .setInputFiles(jsonFile({ ...sampleCharacter, characterName: 'Damaged', playStyle: 42 }));
  for (const reload of [false, true]) {
    if (reload) await page.reload();
    await expect(title).toHaveText('Damaged');
    await goTo(page, 'Actions');
    await expect(page.getByText('Longbow').first()).toBeVisible();
    await expect(heading).toHaveCount(0);
  }

  await page.locator('input[type=file]').setInputFiles(jsonFile(sampleCaster));
  await expect(title).toHaveText(sampleCaster.characterName);
  await page.locator('input[type=file]').setInputFiles(jsonFile(sampleCharacter));
  await expect(title).toHaveText(sampleCharacter.characterName);
  await expect(heading).toHaveCount(0);
  await editPlayStyle(page, 'Written by hand.');
  await expectPlayStyle(page, 'Written by hand.');
});

test('initiative survives export and import, and an unchanged file comes back as it was', async ({
  page,
}) => {
  await openSheet(page, samplePaladin);
  expect(JSON.parse(String(await exportFile(page, 'Export JSON')))).toEqual(samplePaladin);

  await menu(page, 'Edit');
  await page.getByLabel('Initiative', { exact: true }).fill('+9');
  await page.getByRole('button', { name: 'Save', exact: true }).filter({ visible: true }).click();
  const exported = JSON.parse(String(await exportFile(page, 'Export JSON')));
  expect(exported).toMatchObject({ initiative: '+9', initiativeBonus: 9 });

  await page
    .locator('input[type=file]')
    .setInputFiles(jsonFile({ ...exported, characterName: 'Back again' }));
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Back again');
  await page.getByRole('button', { name: 'Roll Initiative' }).filter({ visible: true }).click();
  await expect(page.getByRole('status')).toContainText('+ 9 =');
});
