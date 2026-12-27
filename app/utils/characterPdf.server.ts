import { inflateRawSync } from 'node:zlib';
import { PDFCheckBox, PDFDocument, PDFTextField } from 'pdf-lib';
import type { PdfEdition, PdfFields } from './pdfLink';

const MAX_FIELDS_BYTES = 200_000;

const SMALL_FONT_FIELDS: Record<PdfEdition, string[]> = {
  '2024': [
    'CLASS FEATURES 1',
    'CLASS FEATURES 2',
    'SPECIES TRAITS',
    'FEATS',
    'EQUIPMENT',
    'PERSONALITY',
    'IDEALS',
    'BONDS',
    'FLAWS',
  ],
  original: ['Features and Traits', 'Equipment', 'AttacksSpellcasting', 'Backstory'],
};

/** The templates are built into the server code, so no host has to be told to ship them. */
async function loadTemplate(edition: PdfEdition): Promise<string> {
  const template =
    edition === '2024'
      ? await import('~/assets/character-sheet-2024.pdf?inline')
      : await import('~/assets/character-sheet-original.pdf?inline');
  return template.default;
}

/** Reads the field values out of a link made by buildPdfLink. Null if they aren't valid. */
export function readPdfFields(params: URLSearchParams): PdfFields | null {
  const data = params.get('data');
  const raw = params.get('raw');
  try {
    const json = data
      ? inflateRawSync(Buffer.from(data, 'base64url'), { maxOutputLength: MAX_FIELDS_BYTES })
      : Buffer.from(raw ?? '', 'base64url');
    const fields: unknown = JSON.parse(json.toString('utf8'));
    if (typeof fields !== 'object' || fields === null || Array.isArray(fields)) return null;
    return fields as PdfFields;
  } catch {
    return null;
  }
}

/** The PDF's font covers Western European text only, and pdf-lib fails on anything else. */
function toPrintable(text: string, supported: Set<number>): string {
  const isSupported = (char: string) => char === '\n' || supported.has(char.codePointAt(0)!);
  return Array.from(
    text
      .replace(/\r\n?/g, '\n')
      .replace(/\t/g, ' ')
      .replace(/\u2212/g, '-'),
  )
    .map((char) => {
      if (isSupported(char)) return char;
      const withoutAccents = char.normalize('NFKD').replace(/\p{M}/gu, '');
      return Array.from(withoutAccents).every(isSupported) ? withoutAccents : '?';
    })
    .join('');
}

export async function fillCharacterPdf(
  edition: PdfEdition,
  values: PdfFields,
): Promise<Uint8Array<ArrayBuffer>> {
  const pdf = await PDFDocument.load(await loadTemplate(edition));
  const form = pdf.getForm();
  const supported = new Set(form.getDefaultFont().getCharacterSet());

  for (const field of form.getFields()) {
    const name = field.getName();
    if (!Object.hasOwn(values, name)) continue;
    const value = values[name];
    if (field instanceof PDFCheckBox) {
      if (value === true) field.check();
    } else if (field instanceof PDFTextField && typeof value === 'string') {
      const text = toPrintable(value, supported);
      const maxLength = field.getMaxLength();
      field.setText(maxLength === undefined ? text : text.slice(0, maxLength));
      if (SMALL_FONT_FIELDS[edition].includes(name)) {
        try {
          field.setFontSize(8);
        } catch {
          // Some template fields set no font, so they have no size to change.
        }
      }
    }
  }
  return new Uint8Array(await pdf.save());
}

/** Keeps letters and digits of any language, and drops what Android and Windows refuse. */
export function pdfFilename(characterName: string, edition: PdfEdition): string {
  const name = characterName
    .replace(/[^\p{L}\p{M}\p{N} _-]/gu, '')
    .trim()
    .replace(/ +/g, '_')
    .slice(0, 100);
  return `${name || 'Character'}_DnD_Sheet${edition === '2024' ? '_2024' : ''}.pdf`;
}
