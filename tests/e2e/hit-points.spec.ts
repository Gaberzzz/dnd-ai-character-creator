import { expect, test, type Page } from '@playwright/test';
import { sampleCaster } from '../fixtures/sampleCaster';
import { sampleCharacter } from '../fixtures/sampleCharacter';
import { goTo, openSheet, PHONE, SECTIONS } from './helpers';

test.use({ viewport: PHONE, hasTouch: true });

const hp = (page: Page) => page.getByRole('button', { name: /^Hit points/ });

async function change(page: Page, amount: string, button: 'Damage' | 'Heal') {
  await hp(page).tap();
  // The field has focus already, so typing needs no extra tap.
  await expect(page.getByLabel('Amount', { exact: true })).toBeFocused();
  await page.keyboard.type(amount);
  await page.getByRole('button', { name: button, exact: true }).tap();
  await expect(page.getByRole('group', { name: 'Change hit points' })).toBeHidden();
}

test('a fight: damage, healing, temporary hit points, a slot and a long rest', async ({ page }) => {
  await openSheet(page, { ...sampleCaster, currentHitPoints: '100', temporaryHitPoints: '0' });
  await change(page, '7', 'Damage');
  await expect(hp(page)).toHaveAccessibleName('Hit points 93 of 127. Change');
  await change(page, '3', 'Heal');
  await expect(hp(page)).toHaveAccessibleName('Hit points 96 of 127. Change');
  await hp(page).tap();
  await expect(page.getByLabel('Amount', { exact: true })).toHaveValue('');
  await expect(page.getByRole('button', { name: 'Damage', exact: true })).toBeDisabled();
  await page.getByLabel('Temporary HP').fill('5');
  await page.getByRole('button', { name: 'Close' }).tap();
  await expect(hp(page)).toHaveAccessibleName('Hit points 96 of 127, 5 temporary. Change');

  await goTo(page, 'Spells');
  const restore = page.getByRole('button', { name: 'Restore a 1st level slot' });
  await expect(restore).toBeDisabled();
  await page.getByRole('button', { name: 'Use a 1st level slot' }).tap();
  await expect(restore).toBeEnabled();

  const rest = page.getByRole('button', { name: 'Long Rest' });
  page.once('dialog', (dialog) => dialog.dismiss());
  await rest.tap();
  await expect(hp(page)).toHaveAccessibleName('Hit points 96 of 127, 5 temporary. Change');
  page.once('dialog', (dialog) => dialog.accept());
  await rest.tap();
  await expect(hp(page)).toHaveAccessibleName('Hit points 127 of 127. Change');
  await expect(restore).toBeDisabled();
});

test('damage can be taken from every section', async ({ page }) => {
  await openSheet(page, sampleCharacter);
  let expected = 28;
  for (const section of SECTIONS) {
    await goTo(page, section);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await change(page, '1', 'Damage');
    await expect(hp(page)).toHaveAccessibleName(`Hit points ${--expected} of 28. Change`);
  }
});

test('clearing the history asks first', async ({ page }) => {
  await openSheet(page, sampleCharacter);
  await page.getByRole('button', { name: 'Roll Initiative' }).filter({ visible: true }).tap();
  await goTo(page, 'Rolls');
  page.once('dialog', (dialog) => dialog.dismiss());
  await page.getByRole('button', { name: 'Clear' }).tap();
  await expect(page.getByText('(1)')).toBeVisible();
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Clear' }).tap();
  await expect(page.getByText('No rolls yet')).toBeVisible();
});

test('whole numbers get a number pad; bonuses keep a minus sign', async ({ page }) => {
  await openSheet(page, sampleCharacter);
  await page.getByRole('button', { name: 'Menu' }).tap();
  await page.getByRole('button', { name: 'Edit', exact: true }).tap();
  for (const name of ['Current hit points', 'Armor class', 'Strength score']) {
    await expect(page.getByLabel(name)).toHaveAttribute('inputmode', 'numeric');
  }
  await expect(page.getByLabel('Strength save bonus or penalty')).not.toHaveAttribute('inputmode');
  await goTo(page, 'Inventory');
  await expect(page.getByLabel('GP')).toHaveAttribute('inputmode', 'numeric');
});
