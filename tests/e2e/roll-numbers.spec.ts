import { expect, test, type Page } from '@playwright/test';
import { samplePaladin } from '../fixtures/samplePaladin';
import { expectNoOverflow, goTo, openSheet, smallControls, type SectionName } from './helpers';

const WIDTHS = {
  phone: { width: 360, height: 740 },
  desktop: { width: 1440, height: 900 },
};

/** Opens a section at any width. Desktop always shows Stats and Rolls. */
async function open(page: Page, section: SectionName) {
  if (page.viewportSize()!.width < 640) await goTo(page, section);
  else if (section !== 'Stats' && section !== 'Rolls') {
    await page.getByRole('button', { name: section, exact: true }).click();
  }
}

/** Rows that roll have their number after the name: "Roll Longbow Damage, 1d8 piercing". */
const visible = (page: Page, name: string) =>
  page.getByRole('button', { name: new RegExp(`^${name}(,|$)`) }).filter({ visible: true });
// Not the pop-up with the result, which is a button too
const smites = (page: Page) =>
  page.getByRole('button', { name: /^Divine Smite(: no slots left)?$/ });
const smite = (page: Page) => smites(page).first();

async function edit(page: Page) {
  const menu = visible(page, 'Menu');
  if (await menu.count()) await menu.click();
  await visible(page, 'Edit').click();
}

for (const [device, size] of Object.entries(WIDTHS)) {
  test.describe(`on a ${device}`, () => {
    test.use({ viewport: size, hasTouch: device === 'phone' });

    test('unreadable damage gives a message and no roll', async ({ page }) => {
      await openSheet(page, samplePaladin);
      const posted: string[] = [];
      page.on('request', (r) => {
        if (r.method() === 'POST' && r.url().includes('/api/rolls')) posted.push(r.url());
      });
      await open(page, 'Actions');
      await visible(page, 'Roll Odd Relic Damage').click();

      const alert = page.getByRole('alert');
      await expect(alert).toContainText("Can't roll Odd Relic.");
      await expect(alert).toContainText('"special" isn\'t a damage formula');
      const dismiss = alert.getByRole('button', { name: 'Dismiss' });
      await expect(dismiss).toBeInViewport({ ratio: 1 });
      if (device === 'phone') {
        const message = (await alert.locator('> div').boundingBox())!;
        const nav = (await page.getByRole('navigation').boundingBox())!;
        expect(message.y + message.height).toBeLessThanOrEqual(nav.y);
        expect(await smallControls(page)).toEqual([]);
      }
      await expectNoOverflow(page);

      await open(page, 'Rolls');
      await expect(alert).toContainText('Odd Relic');
      await expect(page.getByText('No rolls yet')).toBeVisible();
      await dismiss.click();
      await expect(alert).toBeEmpty();
      expect(posted).toEqual([]);

      // The next roll that works also clears it.
      await open(page, 'Actions');
      await visible(page, 'Roll Odd Relic Damage').click();
      await expect(alert).not.toBeEmpty();
      await visible(page, 'Roll Longbow Damage').click();
      await expect(alert).toBeEmpty();
      expect(posted).toHaveLength(1);
    });

    test('the history shows each damage type in full', async ({ page }) => {
      await openSheet(page, samplePaladin);
      await open(page, 'Actions');
      await visible(page, 'Roll Flame Tongue Longsword Damage').click();
      await visible(page, 'Roll Longsword Damage').click();
      await open(page, 'Rolls');
      const typed = page.getByText(/^\[\d\] \+ 4 slashing \+ \[\d \+ \d\] fire = \d+$/);
      const noted = page.getByText(/^\[\d\] \+ 4 = \d+ \(not included: \+2 while raging\)$/);
      for (const line of [typed, noted]) {
        await expect(line.last()).toBeVisible();
        expect(await line.last().evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
      }
      await expectNoOverflow(page);
    });

    test('initiative keeps its bonus', async ({ page }) => {
      await openSheet(page, samplePaladin);
      const field = page.getByLabel('Initiative', { exact: true });
      const save = () => visible(page, 'Save').click();
      const expectInitiative = async (bonus: number) => {
        await visible(page, 'Roll Initiative').click();
        await open(page, 'Rolls');
        await expect(
          page.getByText(new RegExp(`^\\d+ \\+ ${bonus} = \\d+( \\(natural (20|1)\\))?$`)).last(),
        ).toBeVisible();
      };
      await expectInitiative(5);

      await edit(page);
      await expect(field).toHaveValue('+5');
      await field.fill('+9');
      await save();
      await page.reload({ waitUntil: 'networkidle' });
      await expectInitiative(9);

      await edit(page);
      await open(page, 'Stats');
      await page.getByLabel('Dexterity score', { exact: true }).fill('14');
      await expect(field).toHaveValue('+11');
      await visible(page, 'Cancel').click();
      await expectInitiative(9);

      await edit(page);
      await open(page, 'Stats');
      await page.getByLabel('Dexterity score', { exact: true }).fill('14');
      await save();
      await expectInitiative(11);

      await edit(page);
      await field.fill('');
      await save();
      await expectInitiative(2);
    });

    test('a save-based attack offers only its damage', async ({ page }) => {
      await openSheet(page, samplePaladin);
      await open(page, 'Actions');
      await expect(page.getByText('DEX save, DC 13')).toBeVisible();
      await expect(page.getByRole('button', { name: 'Roll Breath Weapon Attack' })).toHaveCount(0);
      // Smites: on the two longswords and the unknown relic, not on the bow or the breath
      await expect(smites(page)).toHaveCount(3);
    });

    test('a smite spends a slot until none are left', async ({ page }) => {
      await openSheet(page, samplePaladin);
      const use = async (level: '1st' | '2nd') => {
        await smite(page).click();
        await page.getByRole('button', { name: new RegExp(`^${level} level`) }).click();
        await expect(page.getByRole('button', { name: /^1st level/ })).toHaveCount(0);
      };
      await open(page, 'Actions');
      await smite(page).click();
      await expect(page.getByRole('button', { name: /^2nd level/ })).toBeInViewport({ ratio: 1 });
      if (device === 'phone') await expectNoOverflow(page);
      await smite(page).click();

      await use('2nd');
      await open(page, 'Spells');
      await expect(page.getByText('1 of 2 left', { exact: true })).toBeVisible();

      await open(page, 'Actions');
      await use('2nd');
      await smite(page).click();
      await expect(page.getByRole('button', { name: /^2nd level/ })).toBeDisabled();
      await expect(page.getByRole('button', { name: /^1st level/ })).toBeEnabled();
      await smite(page).click();
      for (let i = 0; i < 4; i++) await use('1st');
      await expect(smite(page)).toHaveText('Divine Smite: no slots left');
      await expect(smite(page)).toBeDisabled();

      await page.reload({ waitUntil: 'networkidle' });
      await open(page, 'Actions');
      await expect(smite(page)).toBeDisabled();

      await open(page, 'Spells');
      await page.getByRole('button', { name: 'Restore a 1st level slot' }).click();
      await open(page, 'Actions');
      await expect(smite(page)).toBeEnabled();
    });
  });
}

test('a critical hit feature needs a weapon die', async ({ page }) => {
  await openSheet(page, {
    ...samplePaladin,
    race: 'Half-Orc',
    attacks: [{ name: 'Club', atkBonus: '+7', damage: '1 piercing' }],
  });
  await open(page, 'Actions');
  await page.getByRole('button', { name: /Savage Attacks/ }).click();
  await expect(page.getByRole('alert')).toHaveText(
    /Can't roll Savage Attacks\. No weapon die found in "1 piercing"\./,
  );
});
