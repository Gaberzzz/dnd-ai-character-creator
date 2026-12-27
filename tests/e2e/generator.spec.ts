import { expect, test, type Page } from '@playwright/test';
import { sampleCharacter } from '../fixtures/sampleCharacter';
import { expectNoOverflow, mockNetwork, openSheet, PHONE, smallControls } from './helpers';

test.use({ viewport: PHONE, hasTouch: true });

const reply = (content: unknown) => ({
  json: { choices: [{ message: { content: JSON.stringify(content) } }], modelCalls: 1 },
});

async function fillKey(page: Page) {
  await page.getByLabel(/OpenRouter API Key/).fill('test-key');
}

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

test('a level-up with a follow-up question', async ({ page }) => {
  await openSheet(page, sampleCharacter);
  const replies = [
    { type: 'clarification', question: 'Which feat?', options: ['Alert', 'Sharpshooter'] },
    { ...sampleCharacter, classes: [{ name: 'Ranger', subclass: 'Hunter', level: 4 }] },
  ];
  await page.route('**/api/character', (route) => route.fulfill(reply(replies.shift())));
  await page.getByRole('button', { name: 'Menu' }).tap();
  await page.getByRole('button', { name: 'Level Up' }).tap();
  await fillKey(page);
  await page.getByRole('button', { name: 'Generate Character' }).tap();
  await expect(page.getByText('Which feat?')).toBeVisible();
  await expectNoOverflow(page);
  expect(await smallControls(page)).toEqual([]);
  await page.getByRole('button', { name: 'Sharpshooter' }).tap();
  await expect(page.getByText('Ranger (Hunter) 4')).toBeVisible();
});
