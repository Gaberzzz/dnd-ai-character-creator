import { readFile } from 'node:fs/promises';
import { PDFDocument, PDFTextField } from 'pdf-lib';
import type { CharacterData } from '~/types/character';
import { fillCharacterPdf } from '~/utils/characterPdf.server';
import { mapCharacterToPDF, mapCharacterToPDF2024 } from '~/utils/pdfFieldMapping';
import { sampleCaster } from './sampleCaster';
import { sampleCharacter } from './sampleCharacter';

const loadForm = async (edition: string) =>
  (await PDFDocument.load(await readFile(`app/assets/character-sheet-${edition}.pdf`))).getForm();

export const form2024 = await loadForm('2024');
export const formOriginal = await loadForm('original');

export type Edition = '2024' | 'original';
type Form = typeof form2024;

export const mapFor = (edition: Edition) =>
  edition === '2024' ? mapCharacterToPDF2024 : mapCharacterToPDF;

/** The boxes the features go in: the first, and the one it continues in. */
export const FEATURE_BOXES = {
  '2024': ['CLASS FEATURES 1', 'CLASS FEATURES 2'],
  original: ['Features and Traits', 'Feat+Traits'],
} as const;

const VOCABULARY = (
  'you should open each fight from hiding and mark the toughest foe with your favored spell ' +
  'before loosing arrows while allies hold the front then retreat behind cover when wounded'
).split(' ');

/** Words that look like prose and are the same on every run. */
export const prose = (count: number, start = 0) =>
  `${Array.from({ length: count }, (_, i) => VOCABULARY[((i + start) * (i + 7)) % VOCABULARY.length]).join(' ')}.`;

export const WIDE_WORD = 'https://example.com/'.repeat(4);

/** The caster without a play style, with this many class features of about 240 characters. */
export const casterWith = (count: number, extra = ''): CharacterData => {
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

export const CHARACTERS: Array<[name: string, character: CharacterData]> = [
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
export const textBoxes = (form: Form) =>
  Object.fromEntries(
    form
      .getFields()
      .filter((f) => f instanceof PDFTextField && f.isMultiline())
      .map((f) => [
        f.getName(),
        { size: fontSize(f as PDFTextField), text: (f as PDFTextField).getText() ?? '' },
      ]),
  );

export const fillPdf = async (edition: Edition, fields: Parameters<typeof fillCharacterPdf>[1]) => {
  const pdf = await PDFDocument.load(await fillCharacterPdf(edition, fields));
  return { pages: pdf.getPageCount(), form: pdf.getForm() };
};
