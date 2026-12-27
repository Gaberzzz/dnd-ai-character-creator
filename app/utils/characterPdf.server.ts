import { inflateRawSync } from 'node:zlib';
import {
  layoutMultilineText,
  PDFCheckBox,
  PDFDocument,
  PDFTextField,
  TextAlignment,
  type PDFFont,
} from 'pdf-lib';
import type { PdfEdition, PdfFields } from './pdfLink';

const MAX_FIELDS_BYTES = 200_000;

const MAX_FONT_SIZE = 9;
const MIN_FONT_SIZE = 6;
/** Text goes on to the next box rather than get smaller than this. */
const COMFORTABLE_FONT_SIZE = 7.5;

/** Boxes whose text goes on in another box when it doesn't fit. */
const CONTINUED_IN: Record<PdfEdition, Record<string, string>> = {
  '2024': { 'CLASS FEATURES 1': 'CLASS FEATURES 2' },
  original: { 'Features and Traits': 'Feat+Traits' },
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

/** Whether pdf-lib, which draws the text, can fit all of it in a field. */
function fits(text: string, field: PDFTextField, font: PDFFont, fontSize: number): boolean {
  const [widget] = field.acroField.getWidgets();
  const { width, height } = widget.getRectangle();
  const padding = (widget.getBorderStyle()?.getWidth() ?? 0) + 1;
  const bounds = { x: 0, y: 0, width: width - padding * 2, height: height - padding * 2 };
  const { lines, lineHeight } = layoutMultilineText(text, {
    alignment: TextAlignment.Left,
    fontSize,
    font,
    bounds,
  });
  return lines.length * lineHeight <= bounds.height;
}

/** Splits off as much text as `isShortEnough` allows: whole paragraphs, or else whole words. */
function splitText(text: string, isShortEnough: (text: string) => boolean): [string, string] {
  if (isShortEnough(text)) return [text, ''];
  for (const separator of [/\n\n/g, /\s+/g]) {
    const breaks = Array.from(text.matchAll(separator), (match) => match.index);
    let [low, high] = [0, breaks.length];
    while (low < high) {
      const middle = (low + high) >> 1;
      if (isShortEnough(text.slice(0, breaks[middle]))) low = middle + 1;
      else high = middle;
    }
    if (low > 0) return [text.slice(0, breaks[low - 1]), text.slice(breaks[low - 1]).trimStart()];
  }
  return ['', text];
}

/** The template's own font settings can't be read by pdf-lib. Size 0 means "fit the field". */
function setText(field: PDFTextField, text: string, fontSize: number) {
  const appearance = `/Helv ${fontSize} Tf 0 g`;
  field.acroField.setDefaultAppearance(appearance);
  for (const widget of field.acroField.getWidgets()) widget.setDefaultAppearance(appearance);
  field.disableRichFormatting();
  field.setText(text);
}

/**
 * Fills a text box, and then its continuation, at the largest size that fits everything. Text
 * that doesn't fit at the smallest size ends in "…".
 */
function fillTextBox(
  field: PDFTextField,
  continuation: PDFTextField | undefined,
  text: string,
  font: PDFFont,
) {
  const split = (size: number): [string, string] =>
    splitText(text, (part) => fits(part, field, font, size));

  for (let size = MAX_FONT_SIZE; size >= COMFORTABLE_FONT_SIZE; size -= 0.5) {
    if (fits(text, field, font, size)) return setText(field, text, size);
  }
  if (continuation) {
    for (let size = MAX_FONT_SIZE; size >= MIN_FONT_SIZE; size -= 0.5) {
      const [first, rest] = split(size);
      if (first && fits(rest, continuation, font, size)) {
        setText(field, first, size);
        return setText(continuation, rest, size);
      }
    }
    const [first, rest] = split(MIN_FONT_SIZE);
    setText(field, first, MIN_FONT_SIZE);
    return fillTextBox(continuation, undefined, rest, font);
  }
  for (let size = COMFORTABLE_FONT_SIZE - 0.5; size >= MIN_FONT_SIZE; size -= 0.5) {
    if (fits(text, field, font, size)) return setText(field, text, size);
  }
  const words = text.split(/(?<=\s)/);
  let [low, high] = [0, words.length];
  const shortened = (count: number) => `${words.slice(0, count).join('').trimEnd()}…`;
  while (low < high) {
    const middle = (low + high + 1) >> 1;
    if (fits(shortened(middle), field, font, MIN_FONT_SIZE)) low = middle;
    else high = middle - 1;
  }
  setText(field, shortened(low), MIN_FONT_SIZE);
}

export async function fillCharacterPdf(
  edition: PdfEdition,
  values: PdfFields,
): Promise<Uint8Array<ArrayBuffer>> {
  const pdf = await PDFDocument.load(await loadTemplate(edition));
  const form = pdf.getForm();
  const font = form.getDefaultFont();
  const supported = new Set(font.getCharacterSet());

  for (const field of form.getFields()) {
    const name = field.getName();
    if (!Object.hasOwn(values, name)) continue;
    const value = values[name];
    if (field instanceof PDFCheckBox) {
      if (value === true) field.check();
    } else if (field instanceof PDFTextField && typeof value === 'string') {
      const text = toPrintable(value, supported);
      // The 2024 template marks this number as multi-line, but it should fill its box.
      if (field.isMultiline() && name !== 'Current HP') {
        const continuedIn = CONTINUED_IN[edition][name];
        fillTextBox(field, continuedIn ? form.getTextField(continuedIn) : undefined, text, font);
      } else {
        const maxLength = field.getMaxLength();
        setText(field, maxLength === undefined ? text : text.slice(0, maxLength), 0);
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
