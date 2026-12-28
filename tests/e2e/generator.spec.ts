import { expect, test } from '@playwright/test';
import { sampleCharacter } from '../fixtures/sampleCharacter';
import { expectNoOverflow, fillKey, mockNetwork, PHONE, reply, smallControls } from './helpers';

test.use({ viewport: PHONE, hasTouch: true });

for (const width of [320, 390]) {
  test(`the page suits a ${width}px phone`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 });
    await mockNetwork(page);
    await page.goto('/', { waitUntil: 'networkidle' });
    const generate = (await page
      .getByRole('button', { name: 'Generate Character' })
      .boundingBox())!;
    const load = (await page.getByRole('button', { name: 'Import from JSON' }).boundingBox())!;
    expect(load.y).toBeGreaterThanOrEqual(generate.y + generate.height);
    expect(load.width).toBe(generate.width);
    expect(generate.width).toBeGreaterThan(width * 0.75);
    await expectNoOverflow(page);
    expect(await smallControls(page)).toEqual([]);
  });
}

test('progress stays on screen, then the sheet opens and is kept', async ({ page }) => {
  await mockNetwork(page);
  let finish = () => {};
  const finished = new Promise<void>((resolve) => (finish = resolve));
  await page.route('**/api/character', async (route) => {
    await finished;
    await route.fulfill(reply(sampleCharacter));
  });
  await page.goto('/', { waitUntil: 'networkidle' });
  await fillKey(page);
  await page.getByLabel(/Describe your character/).fill('a quiet ranger');
  await page.getByRole('button', { name: 'Generate Character' }).tap();
  await expect(page.getByText('Generating Character...')).toBeInViewport({ ratio: 1 });
  finish();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Smoke Test');
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Smoke Test');
});
