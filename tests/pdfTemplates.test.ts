import { readFile } from 'node:fs/promises';
import { PDFCheckBox, PDFDocument, PDFTextField } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { fillCharacterPdf } from '~/utils/characterPdf.server';
import {
  mapCharacterToPDF,
  mapCharacterToPDF2024,
  SAVES_2024,
  SAVES_ORIGINAL,
  SKILLS_2024,
  SKILLS_ORIGINAL,
  SLOT_MARKS_2024,
  SPELL_LINES_ORIGINAL,
  SPELL_ROWS_2024,
} from '~/utils/pdfFieldMapping';
import type { CharacterData } from '~/types/character';
import { sampleCaster } from './fixtures/sampleCaster';
import { sampleCharacter } from './fixtures/sampleCharacter';

const loadForm = async (edition: string) =>
  (await PDFDocument.load(await readFile(`app/assets/character-sheet-${edition}.pdf`))).getForm();

const form2024 = await loadForm('2024');
const formOriginal = await loadForm('original');

/** Where a field is on its page, with y growing downwards. */
const place = (form: typeof form2024, name: string) => {
  const { x, y, height } = form.getField(name).acroField.getWidgets()[0].getRectangle();
  return { x, y: -(y + height / 2) };
};

type Edition = '2024' | 'original';
type Form = typeof form2024;

const mapFor = (edition: Edition) =>
  edition === '2024' ? mapCharacterToPDF2024 : mapCharacterToPDF;

/** The boxes the features go in: the first, and the one it continues in. */
const FEATURE_BOXES = {
  '2024': ['CLASS FEATURES 1', 'CLASS FEATURES 2'],
  original: ['Features and Traits', 'Feat+Traits'],
} as const;

const VOCABULARY = (
  'you should open each fight from hiding and mark the toughest foe with your favored spell ' +
  'before loosing arrows while allies hold the front then retreat behind cover when wounded'
).split(' ');

/** Words that look like prose and are the same on every run. */
const prose = (count: number, start = 0) =>
  `${Array.from({ length: count }, (_, i) => VOCABULARY[((i + start) * (i + 7)) % VOCABULARY.length]).join(' ')}.`;

const WIDE_WORD = 'https://example.com/'.repeat(4);

/** The caster without a play style, with this many class features of about 240 characters. */
const casterWith = (count: number, extra = ''): CharacterData => {
  const character: CharacterData = {
    ...sampleCaster,
    features: Array.from({ length: count }, (_, i) => ({
      name: `Feature ${i + 1}`,
      description: `${prose(40, i)}${i === 3 ? extra : ''}`,
      category: 'class',
    })),
  };
  delete character.playStyle;
  return character;
};

const CHARACTERS: Array<[name: string, character: CharacterData]> = [
  ['the ranger', sampleCharacter],
  ...[0, 5, 8, 12, 16, 20, 30].map((count): [string, CharacterData] => [
    `the caster with ${count} features`,
    casterWith(count),
  ]),
  ['the caster with a very long word', casterWith(8, ` ${WIDE_WORD} and more after it.`)],
];

const fontSize = (field: PDFTextField) => {
  const appearance = field.acroField.getWidgets()[0].getDefaultAppearance();
  return Number(appearance?.match(/([\d.]+) Tf/)?.[1] ?? 0);
};

/** The text and font size of every multi-line box. */
const textBoxes = (form: Form) =>
  Object.fromEntries(
    form
      .getFields()
      .filter((f) => f instanceof PDFTextField && f.isMultiline())
      .map((f) => [
        f.getName(),
        { size: fontSize(f as PDFTextField), text: (f as PDFTextField).getText() ?? '' },
      ]),
  );

const fillPdf = async (edition: Edition, fields: Parameters<typeof fillCharacterPdf>[1]) => {
  const pdf = await PDFDocument.load(await fillCharacterPdf(edition, fields));
  return { pages: pdf.getPageCount(), form: pdf.getForm() };
};

const expectAscending = (values: number[]) =>
  expect(values).toEqual([...values].sort((a, b) => a - b));

describe.each([
  ['2024', form2024, mapCharacterToPDF2024, SAVES_2024, SKILLS_2024],
  ['original', formOriginal, mapCharacterToPDF, SAVES_ORIGINAL, SKILLS_ORIGINAL],
] as const)('%s template', (_, form, mapFields, saves, skills) => {
  it('has every field the mapping writes, with the right type', () => {
    const fields = new Map(form.getFields().map((f) => [f.getName(), f]));
    // Enough attacks to fill every row.
    const attacks = Array.from({ length: 8 }, () => sampleCaster.attacks[0]);
    const wrong = Object.entries(mapFields({ ...sampleCaster, attacks })).filter(
      ([name, value]) =>
        !(fields.get(name) instanceof (typeof value === 'boolean' ? PDFCheckBox : PDFTextField)),
    );

    expect(wrong).toEqual([]);
  });

  it('has each proficiency mark just left of its value', () => {
    for (const [value, checkbox] of [...Object.values(saves), ...Object.values(skills)]) {
      const [mark, text] = [place(form, checkbox), place(form, value)];
      expect(Math.abs(mark.y - text.y), value).toBeLessThan(5);
      expect(text.x - mark.x, value).toBeGreaterThan(0);
      expect(text.x - mark.x, value).toBeLessThan(15);
    }
  });
});

describe('spell tables', () => {
  it('2024: every cell of a row is on one line, and rows go down the page', () => {
    for (const row of SPELL_ROWS_2024) {
      const cells = [
        row.level,
        row.name,
        row.castingTime,
        row.range,
        row.concentration,
        row.ritual,
        row.material,
        row.notes,
      ].map((name) => place(form2024, name));
      expectAscending(cells.map((c) => c.x));
      for (const cell of cells) expect(Math.abs(cell.y - cells[0].y), row.name).toBeLessThan(5);
    }
    expectAscending(SPELL_ROWS_2024.map((row) => place(form2024, row.name).y));
    expect(new Set(SPELL_ROWS_2024.flatMap((row) => Object.values(row))).size).toBe(30 * 8);
  });

  it('2024: slot marks are beside their level total', () => {
    SLOT_MARKS_2024.forEach((marks, i) => {
      const cells = [`LVL${i + 1} TOTAL`, ...marks].map((name) => place(form2024, name));
      expectAscending(cells.map((c) => c.x));
      expect(cells[cells.length - 1].x - cells[0].x).toBeLessThan(60);
      for (const cell of cells) expect(Math.abs(cell.y - cells[0].y)).toBeLessThan(5);
    });
  });

  it('original: each level has its own lines, below its slots and above the next level', () => {
    // Columns are 189 points apart, so this orders the page by column, then downwards.
    const position = (name: string) => {
      const { x, y } = place(formOriginal, name);
      return Math.floor(x / 189) * 10_000 + y;
    };
    expectAscending(
      SPELL_LINES_ORIGINAL.flatMap((lines, level) => [
        ...(level > 0 ? [`SlotsTotal ${18 + level}`] : []),
        ...lines,
      ]).map(position),
    );
    const inTemplate = formOriginal
      .getFields()
      .map((f) => f.getName())
      .filter((name) => /^Spells \d+$/.test(name));
    expect(SPELL_LINES_ORIGINAL.flat().sort()).toEqual(inTemplate.sort());
  });
});

describe('long text', () => {
  const paragraph = (n: number) => `Feature ${n}: ${'some words that go on and on '.repeat(6)}end.`;
  const paragraphs = (count: number) =>
    Array.from({ length: count }, (_, i) => paragraph(i)).join('\n\n');
  const fill = async (edition: '2024' | 'original', fields: Record<string, string>) =>
    (await PDFDocument.load(await fillCharacterPdf(edition, fields))).getForm();

  it('keeps short text in one box, at a normal size', async () => {
    const form = await fill('2024', { 'CLASS FEATURES 1': 'Rage: Angry.', EQUIPMENT: 'Rope' });

    expect(form.getTextField('CLASS FEATURES 1').getText()).toBe('Rage: Angry.');
    expect(form.getTextField('CLASS FEATURES 2').getText()).toBeFalsy();
    const equipment = form.getTextField('EQUIPMENT').acroField.getWidgets()[0];
    expect(equipment.getDefaultAppearance()).toContain(' 9 Tf');
  });

  it('prints current hit points large', async () => {
    const field = (await fill('2024', { 'Current HP': '28' })).getTextField('Current HP');
    const appearance = field.acroField.getWidgets()[0].getDefaultAppearance();

    expect(Number(appearance?.match(/([\d.]+) Tf/)?.[1])).toBeGreaterThan(20);
  });

  it.each([
    ['2024', 'CLASS FEATURES 1', 'CLASS FEATURES 2', 11],
    ['original', 'Features and Traits', 'Feat+Traits', 15],
  ] as const)('%s: continues %s in %s without losing any', async (edition, first, next, count) => {
    const text = paragraphs(count);
    const form = await fill(edition, { [first]: text });
    const [a, b] = [first, next].map((name) => form.getTextField(name).getText());

    expect(b).toMatch(/^Feature \d+:/);
    expect(`${a}\n\n${b}`).toBe(text);
  });

  it('ends text that still does not fit with "…"', async () => {
    const form = await fill('2024', { PERSONALITY: paragraphs(20) });
    const text = form.getTextField('PERSONALITY').getText()!;

    expect(text).toMatch(/…$/);
    expect(text.length).toBeGreaterThan(200);
  });
});

// The snapshot was made before play styles were printed. A sheet without one must never change.
describe.each(['2024', 'original'] as const)('%s sheet without a play style', (edition) => {
  it.each(CHARACTERS)('stays the same for %s', async (_, character) => {
    const { pages, form } = await fillPdf(edition, mapFor(edition)(character));

    expect({ pages, boxes: textBoxes(form) }).toMatchSnapshot();
  });
});
