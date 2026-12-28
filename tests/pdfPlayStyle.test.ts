import { layoutMultilineText, PDFDocument, StandardFonts, TextAlignment } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import type { CharacterData } from '~/types/character';
import { fillCharacterPdf, layoutExtraPages, wrapText } from '~/utils/characterPdf.server';
import { MAX_PLAY_STYLE_LENGTH, PLAY_STYLE_FIELD } from '~/utils/pdfLink';
import {
  casterWith,
  CHARACTERS,
  FEATURE_BOXES,
  fillPdf,
  mapFor,
  prose,
  textBoxes,
  WIDE_WORD,
} from './fixtures/pdfForms';

const helvetica = await (await PDFDocument.create()).embedFont(StandardFonts.Helvetica);

describe('wrapText', () => {
  it('breaks lines exactly where pdf-lib does', () => {
    let seed = 1;
    const random = (max: number) => {
      seed = (seed * 48271) % 2147483647;
      return seed % max;
    };
    const pick = <T>(items: T[]) => items[random(items.length)];
    const words = ['a', 'AVAToY', 'foe.', 'hiding', 'enchantment', 'you', '“é”', '-1'];
    const spaces = [' ', ' ', ' ', '  ', '\n', '\n\n', '\u00a0', ' \n'];
    let wide = 0;

    for (let i = 0; i < 400; i++) {
      const pool = i % 4 === 0 ? [...words, 'x'.repeat(60)] : words;
      const text =
        Array.from({ length: random(60) }, () => pick(pool) + pick(spaces)).join('') +
        pick(['', 'end.', ' ']);
      const [fontSize, width] = [pick([6, 7.5, 9, 11]), pick([165, 180, 354, 504])];
      const bounds = { x: 0, y: 0, width, height: 100 };
      const layout = { alignment: TextAlignment.Left, fontSize, font: helvetica, bounds };
      const expected = layoutMultilineText(text, layout).lines;
      const { lines, tooWide } = wrapText(text, helvetica, fontSize, width);

      expect(lines, JSON.stringify(text)).toEqual(expected.map((line) => line.text));
      expect(tooWide, JSON.stringify(text)).toBe(expected.some((line) => line.width >= width));
      if (tooWide) wide++;
    }
    expect(wide).toBeGreaterThan(20);
  });
});

const PLAY_STYLES = {
  '120 words': prose(120),
  '2,000 characters': `${prose(500).slice(0, 1999)}.`,
};
const [caster0, caster5, caster30] = [0, 5, 30].map((count) => casterWith(count));
const withoutSpaces = (text: string) => text.replace(/\s/g, '');

describe.each(['2024', 'original'] as const)('play style on the %s sheet', (edition) => {
  const [firstBox, nextBox] = FEATURE_BOXES[edition];
  const fieldsFor = (character: CharacterData, playStyle?: string) =>
    mapFor(edition)({ ...character, playStyle });
  const fill = (character: CharacterData, playStyle: string) =>
    fillPdf(edition, fieldsFor(character, playStyle));
  /** The same character without a play style. Kept, because each PDF takes a while to make. */
  const plain = new Map<CharacterData, ReturnType<typeof fillPdf>>();
  const fillPlain = (character: CharacterData) => {
    if (!plain.has(character)) plain.set(character, fillPdf(edition, fieldsFor(character)));
    return plain.get(character)!;
  };

  it('goes ahead of the features when both fit', async () => {
    const playStyle = PLAY_STYLES['120 words'];
    const before = await fillPlain(caster5);
    const { pages, form } = await fill(caster5, playStyle);
    const [first, next] = [firstBox, nextBox].map((name) => form.getTextField(name).getText());

    expect(first).toMatch(/^Play Style: /);
    const features = fieldsFor(caster5)[firstBox];
    expect([first, next].filter(Boolean).join('\n\n')).toBe(
      `Play Style: ${playStyle}\n\n${features}`,
    );
    expect(pages).toBe(before.pages);
  });

  it('stands alone when there are no features', async () => {
    const { form } = await fill(caster0, 'Hide.\nThen shoot.');

    expect(form.getTextField(firstBox).getText()).toBe('Play Style: Hide.\nThen shoot.');
  });

  it('goes on an extra page when the features need the room', async () => {
    const before = await fillPlain(caster30);
    const { pages, form } = await fill(caster30, PLAY_STYLES['120 words']);

    expect(textBoxes(form)).toEqual(textBoxes(before.form));
    expect(pages).toBe(before.pages + 1);
  });

  const cases = CHARACTERS.flatMap(([name, character]) =>
    Object.entries(PLAY_STYLES).map(([length, playStyle]) => ({
      name,
      length,
      character,
      playStyle,
    })),
  );
  it.each(cases)('loses nothing for $name with $length', async ({ character, playStyle }) => {
    const before = await fillPlain(character);
    const after = await fill(character, playStyle);
    const [boxesBefore, boxesAfter] = [textBoxes(before.form), textBoxes(after.form)];

    if (after.pages > before.pages) {
      expect(boxesAfter).toEqual(boxesBefore);
      return;
    }
    const features = String(fieldsFor(character)[firstBox] ?? '');
    expect(withoutSpaces(boxesAfter[firstBox].text + boxesAfter[nextBox].text)).toBe(
      withoutSpaces(`Play Style: ${playStyle}${features}`),
    );
    if (edition === 'original') expect(boxesAfter[firstBox].text).toContain(playStyle);
    expect(boxesAfter[firstBox].size).toBeGreaterThanOrEqual(6);
    for (const name of [firstBox, nextBox]) {
      delete boxesBefore[name];
      delete boxesAfter[name];
    }
    expect(boxesAfter).toEqual(boxesBefore);
  });

  it('goes on an extra page when a word is too wide for the box', async () => {
    const before = await fillPlain(caster0);
    const after = await fill(caster0, `See ${'x'.repeat(100)} for tips.`);

    expect(after.pages).toBe(before.pages + 1);
    expect(textBoxes(after.form)).toEqual(textBoxes(before.form));
  });

  it('continues on more pages when it has very many lines', async () => {
    const before = await fillPlain(caster0);
    const after = await fill(caster0, Array(200).fill('go').join('\n'));

    expect(after.pages).toBeGreaterThan(before.pages + 1);
  });

  it.each([[' \n '], [42], [['x']], [null]])('ignores %j in a link', async (value) => {
    const fields = fieldsFor(caster5);
    const before = await fillPlain(caster5);
    const after = await fillPdf(edition, { ...fields, [PLAY_STYLE_FIELD]: value as string });

    expect(after.pages).toBe(before.pages);
    expect(textBoxes(after.form)).toEqual(textBoxes(before.form));
  });

  it('ignores what a hand-made link has past the limit', async () => {
    const fields = { [PLAY_STYLE_FIELD]: 'go\n'.repeat(50_000) };
    const limited = { [PLAY_STYLE_FIELD]: 'go\n'.repeat(50_000).slice(0, 2001) };

    expect((await fillPdf(edition, fields)).pages).toBe((await fillPdf(edition, limited)).pages);
  });

  it.each([
    ['26 features', casterWith(26)],
    ['a very long word in a feature', casterWith(8, ` ${WIDE_WORD}`)],
  ])('takes under 3 seconds with %s', async (_, character) => {
    const fields = fieldsFor(character, PLAY_STYLES['2,000 characters']);
    const start = performance.now();
    await fillCharacterPdf(edition, fields);

    expect(performance.now() - start).toBeLessThan(3000);
  });
});

describe('layoutExtraPages', () => {
  const pageSize = { width: 603, height: 774 };
  const margin = 54;

  it.each([
    ['120 words', 'Mira', PLAY_STYLES['120 words']],
    ['2,000 characters', 'Mira', PLAY_STYLES['2,000 characters']],
    ['a very long word', 'Mira', `See ${'x'.repeat(100)} for tips.`],
    ['many lines', 'Mira', Array(200).fill('go').join('\n')],
    ['the widest letters', '@'.repeat(255), `${'@'.repeat(100)} end`],
    ['a full-length text', 'Mira', 'word '.repeat(MAX_PLAY_STYLE_LENGTH / 5)],
  ])('holds the name, the label and all of %s, inside the margins', (_, name, text) => {
    const pages = layoutExtraPages(name, text, helvetica, pageSize);
    const lines = pages.flat();

    expect(withoutSpaces(lines.map((line) => line.text).join(''))).toBe(
      withoutSpaces(`${name}Play Style${text}`),
    );
    for (const line of lines) {
      const width = helvetica.widthOfTextAtSize(line.text, line.size);
      expect(line.x).toBe(margin);
      expect(line.x + width).toBeLessThanOrEqual(pageSize.width - margin);
      expect(line.y).toBeGreaterThanOrEqual(margin);
      expect(line.y + line.size).toBeLessThanOrEqual(pageSize.height - margin);
    }
    for (const page of pages) {
      const ys = page.map((line) => line.y);
      expect(ys).toEqual([...new Set(ys)].sort((a, b) => b - a));
    }
  });
});

describe('fillCharacterPdf', () => {
  it('prints each text field once, even where the template stacks two widgets', async () => {
    const filled = await PDFDocument.load(
      await fillCharacterPdf('2024', { 'CHA SAVE': '+2', 'SPELL NAME0': 'Prestidigitation' }),
    );
    const form = filled.getForm();
    for (const name of ['CHA SAVE', 'SPELL NAME0', 'SPELL NAME6', 'SPELL NOTES17']) {
      expect(form.getTextField(name).acroField.getWidgets()).toHaveLength(1);
    }
    const annotations = filled.getPages().flatMap((page) => page.node.Annots()?.asArray() ?? []);
    expect(new Set(annotations.map(String)).size).toBe(annotations.length);
  });
});
