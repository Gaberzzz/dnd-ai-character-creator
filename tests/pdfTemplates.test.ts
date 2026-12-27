import { readFile } from 'node:fs/promises';
import { PDFCheckBox, PDFDocument, PDFTextField } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { fillCharacterPdf } from '~/utils/characterPdf.server';
import {
  ARMOR_TRAINING_2024,
  ATTUNEMENT_ROWS_2024,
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
import { sampleCaster } from './fixtures/sampleCaster';

const loadForm = async (edition: string) =>
  (await PDFDocument.load(await readFile(`app/assets/character-sheet-${edition}.pdf`))).getForm();

const form2024 = await loadForm('2024');
const formOriginal = await loadForm('original');

/** Where a field is on its page, with y growing downwards. */
const place = (form: typeof form2024, name: string) => {
  const { x, y, height } = form.getField(name).acroField.getWidgets()[0].getRectangle();
  return { x, y: -(y + height / 2) };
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

describe('2024 proficiencies and attunement', () => {
  it('has the armor marks on one line, in order', () => {
    const marks = Object.values(ARMOR_TRAINING_2024).map((name) => place(form2024, name));
    expectAscending(marks.map((m) => m.x));
    for (const mark of marks) expect(Math.abs(mark.y - marks[0].y)).toBeLessThan(5);
  });

  it('has an attunement mark beside each item, from top to bottom', () => {
    expectAscending(ATTUNEMENT_ROWS_2024.map(([field]) => place(form2024, field).y));
    for (const [field, checkbox] of ATTUNEMENT_ROWS_2024) {
      expect(Math.abs(place(form2024, field).y - place(form2024, checkbox).y)).toBeLessThan(8);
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
