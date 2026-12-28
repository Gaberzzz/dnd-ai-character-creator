import { expect, type Page } from '@playwright/test';
import type { CharacterData } from '~/types/character';

export const PHONE = { width: 390, height: 844 };
export const SECTIONS = [
  'Stats',
  'Actions',
  'Spells',
  'Rolls',
  'Inventory',
  'Features',
  'Background',
] as const;
export type SectionName = (typeof SECTIONS)[number];

/** Answers the shared-roll requests and blocks every other site, so no test leaves the machine. */
export async function mockNetwork(page: Page, sharedRolls: unknown[] = []) {
  await page.route(
    (url) => url.hostname !== 'localhost',
    (route) => route.abort(),
  );
  await page.route('**/api/rolls*', (route) => route.fulfill({ json: { rolls: sharedRolls } }));
}

/** An answer from /api/character. */
export const reply = (content: unknown) => ({
  json: { choices: [{ message: { content: JSON.stringify(content) } }], modelCalls: 1 },
});

export async function fillKey(page: Page) {
  await page.getByLabel(/OpenRouter API Key/).fill('test-key');
}

export const jsonFile = (character: unknown) => ({
  name: 'character.json',
  mimeType: 'application/json',
  buffer: Buffer.from(typeof character === 'string' ? character : JSON.stringify(character)),
});

/** Imports the character on the generator page. Playwright closes the "imported" alert itself. */
export async function importCharacter(page: Page, character: CharacterData) {
  await page.locator('input[type=file]').setInputFiles(jsonFile(character));
  await expect(page.getByRole('heading', { name: character.characterName })).toBeVisible();
}

export async function openSheet(page: Page, character: CharacterData) {
  await mockNetwork(page);
  // Waiting for the network to settle makes sure the page has hydrated.
  await page.goto('/', { waitUntil: 'networkidle' });
  await importCharacter(page, character);
}

export const bar = (page: Page) => page.getByRole('navigation', { name: 'Sheet sections' });

/** Opens a section with the bottom bar. Returns how many taps it took. */
export async function goTo(page: Page, section: SectionName): Promise<number> {
  const inMore = ['Inventory', 'Features', 'Background'].includes(section);
  if (inMore) await bar(page).getByRole('button', { name: 'More' }).click();
  await bar(page).getByRole('button', { name: section, exact: true }).click();
  return inMore ? 2 : 1;
}

/** Text or controls that are cut off, stick out of their box or leave the screen. */
export async function overflowing(page: Page): Promise<string[]> {
  const width = page.viewportSize()!.width;
  return page.evaluate((width) => {
    const problems: string[] = [];
    const root = document.documentElement;
    if (root.scrollWidth > width) problems.push(`page is ${root.scrollWidth}px wide`);
    for (const el of document.body.querySelectorAll<HTMLElement>('*')) {
      const box = el.getBoundingClientRect();
      if (!box.width || !box.height || el.closest('svg, .sr-only')) continue;
      const name = `<${el.tagName.toLowerCase()} class="${el.className}"> ${(el.textContent ?? '').trim().slice(0, 40)}`;
      if (box.right > width + 1 || box.left < -1) problems.push(`off screen: ${name}`);
      const style = getComputedStyle(el);
      const isField = ['INPUT', 'SELECT', 'TEXTAREA', 'OPTION'].includes(el.tagName);
      const shortened = style.textOverflow === 'ellipsis';
      if (!isField && !shortened && el.clientWidth && el.scrollWidth > el.clientWidth + 1) {
        problems.push(`${el.scrollWidth}px in ${el.clientWidth}px: ${name}`);
      }
    }
    return problems;
  }, width);
}

export async function expectNoOverflow(page: Page) {
  expect(await overflowing(page)).toEqual([]);
}

/** Controls whose touch area, including a label around them, is under 44×44. */
export async function smallControls(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const small: string[] = [];
    const selector = 'button, a[href], select, textarea, input:not([type=file])';
    for (const el of document.querySelectorAll<HTMLElement>(selector)) {
      const readOnly = el.matches('input[type=checkbox]:disabled');
      const box = (el.closest('label') ?? el).getBoundingClientRect();
      if (!box.width || readOnly || getComputedStyle(el).pointerEvents === 'none') continue;
      if (box.width < 43.5 || box.height < 43.5) {
        const label = el.getAttribute('aria-label') || el.title || el.textContent || el.className;
        small.push(`${label.trim().slice(0, 50)} (${box.width.toFixed()}×${box.height.toFixed()})`);
      }
    }
    return small;
  });
}
