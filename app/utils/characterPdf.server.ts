import { inflateRawSync } from 'node:zlib';
import { PDFCheckBox, PDFDocument, PDFTextField, type PDFFont } from 'pdf-lib';
import {
  MAX_PLAY_STYLE_LENGTH,
  PLAY_STYLE_FIELD,
  type PdfEdition,
  type PdfFields,
} from './pdfLink';

const MAX_FIELDS_BYTES = 200_000;

const MAX_FONT_SIZE = 9;
const MIN_FONT_SIZE = 6;
/** Text goes on to the next box rather than get smaller than this. */
const COMFORTABLE_FONT_SIZE = 7.5;

/** The box for features, and the one where they go on when they don't fit. */
const FEATURE_BOXES: Record<PdfEdition, { first: string; next: string; nextPage: boolean }> = {
  '2024': { first: 'CLASS FEATURES 1', next: 'CLASS FEATURES 2', nextPage: false },
  original: { first: 'Features and Traits', next: 'Feat+Traits', nextPage: true },
};
const NAME_FIELD: Record<PdfEdition, string> = { '2024': 'Name', original: 'CharacterName' };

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

/**
 * Breaks text into the same lines as pdf-lib, which draws it. pdf-lib's own function takes many
 * seconds on a long paragraph. Like pdf-lib, this puts a word that is wider than the line, and the
 * rest of its paragraph, on one line. `tooWide` says that this happened.
 */
export function wrapText(
  text: string,
  font: PDFFont,
  fontSize: number,
  width: number,
): { lines: string[]; tooWide: boolean } {
  const lines: string[] = [];
  let tooWide = false;
  for (const paragraph of text.split('\n')) {
    let rest: string | undefined = paragraph;
    while (rest !== undefined) {
      let end = 0;
      for (let i = 1; i <= rest.length; i++) {
        if (i < rest.length && !/\s/.test(rest[i])) continue;
        if (font.widthOfTextAtSize(rest.slice(0, i), fontSize) >= width) break;
        end = i;
      }
      if (end === 0) {
        if (rest) tooWide = true;
        end = rest.length;
      }
      lines.push(rest.slice(0, end));
      // White space at the end of a paragraph can add an empty line, as in pdf-lib.
      rest = end < rest.length ? rest.slice(end).trim() : undefined;
    }
  }
  return { lines, tooWide };
}

/** The part of a field that pdf-lib draws text in. */
function innerSize(field: PDFTextField): { width: number; height: number } {
  const [widget] = field.acroField.getWidgets();
  const { width, height } = widget.getRectangle();
  const padding = (widget.getBorderStyle()?.getWidth() ?? 0) + 1;
  return { width: width - padding * 2, height: height - padding * 2 };
}

/** Whether pdf-lib can fit all of the text in a field. */
function fits(text: string, field: PDFTextField, font: PDFFont, fontSize: number): boolean {
  const { width, height } = innerSize(field);
  const lineHeight = font.heightAtSize(fontSize) * 1.2;
  return wrapText(text, font, fontSize, width).lines.length * lineHeight <= height;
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

/**
 * Some 2024 template fields (CHA SAVE, two spell names and a few other spell cells) have two
 * widgets stacked in the same place. Each gets the text drawn, so it prints twice and looks bold.
 */
function removeStackedWidgets(pdf: PDFDocument, field: PDFTextField) {
  const widgets = field.acroField.getWidgets();
  const seen = new Set<string>();
  for (let i = widgets.length - 1; i >= 0; i--) {
    const { x, y, width, height } = widgets[i].getRectangle();
    const key = [x, y, width, height].map(Math.round).join(',');
    if (!seen.has(key)) {
      seen.add(key);
      continue;
    }
    const ref = pdf.context.getObjectRef(widgets[i].dict);
    if (ref) pdf.getPages().forEach((page) => page.node.removeAnnot(ref));
    field.acroField.removeWidget(i);
  }
}

/** The template's own font settings can't be read by pdf-lib. Size 0 means "fit the field". */
function setText(field: PDFTextField, text: string, fontSize: number) {
  const appearance = `/Helv ${fontSize} Tf 0 g`;
  field.acroField.setDefaultAppearance(appearance);
  for (const widget of field.acroField.getWidgets()) widget.setDefaultAppearance(appearance);
  field.disableRichFormatting();
  field.setText(text);
}

interface BoxLayout {
  first: string;
  rest: string;
  fontSize: number;
}

/**
 * The largest size at which a text box and its continuation hold everything, or null if there is
 * none. The first box gets at least `minFirst` characters.
 */
function layoutInBoxes(
  field: PDFTextField,
  continuation: PDFTextField | undefined,
  text: string,
  font: PDFFont,
  minFirst = 0,
): BoxLayout | null {
  for (let size = MAX_FONT_SIZE; size >= COMFORTABLE_FONT_SIZE; size -= 0.5) {
    if (fits(text, field, font, size)) return { first: text, rest: '', fontSize: size };
  }
  if (continuation) {
    for (let size = MAX_FONT_SIZE; size >= MIN_FONT_SIZE; size -= 0.5) {
      const [first, rest] = splitText(text, (part) => fits(part, field, font, size));
      if (first && first.length >= minFirst && fits(rest, continuation, font, size)) {
        return { first, rest, fontSize: size };
      }
    }
    return null;
  }
  for (let size = COMFORTABLE_FONT_SIZE - 0.5; size >= MIN_FONT_SIZE; size -= 0.5) {
    if (fits(text, field, font, size)) return { first: text, rest: '', fontSize: size };
  }
  return null;
}

function setBoxes(field: PDFTextField, continuation: PDFTextField | undefined, layout: BoxLayout) {
  setText(field, layout.first, layout.fontSize);
  if (continuation && layout.rest) setText(continuation, layout.rest, layout.fontSize);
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
  const layout = layoutInBoxes(field, continuation, text, font);
  if (layout) return setBoxes(field, continuation, layout);
  if (continuation) {
    const [first, rest] = splitText(text, (part) => fits(part, field, font, MIN_FONT_SIZE));
    setText(field, first, MIN_FONT_SIZE);
    return fillTextBox(continuation, undefined, rest, font);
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

const PAGE_MARGIN = 54;

interface PageLine {
  text: string;
  size: number;
  x: number;
  y: number;
}

/** The lines on the pages that hold a play style the sheet has no room for. */
export function layoutExtraPages(
  characterName: string,
  playStyle: string,
  font: PDFFont,
  pageSize: { width: number; height: number },
): PageLine[][] {
  const lines = (text: string, size: number, longestWord: number) =>
    wrapText(
      // So that no word is wider than the page, even one made of the widest letter.
      text.replace(new RegExp(`\\S{${longestWord}}(?=\\S)`, 'g'), '$& '),
      font,
      size,
      pageSize.width - PAGE_MARGIN * 2,
    ).lines.map((line) => ({ text: line, size }));

  const pages: PageLine[][] = [[]];
  const top = pageSize.height - PAGE_MARGIN;
  let y = top;
  for (const line of [
    ...lines(characterName, 16, 30),
    ...lines('Play Style', 16, 30),
    ...lines(playStyle, 11, 40),
  ]) {
    const lineHeight = line.size * 1.3;
    if (y - lineHeight < PAGE_MARGIN) {
      pages.push([]);
      y = top;
    }
    y -= lineHeight;
    pages[pages.length - 1].push({ ...line, x: PAGE_MARGIN, y });
  }
  return pages;
}

function drawExtraPages(pdf: PDFDocument, characterName: string, playStyle: string, font: PDFFont) {
  const size = pdf.getPage(0).getSize();
  for (const lines of layoutExtraPages(characterName, playStyle, font, size)) {
    const page = pdf.addPage([size.width, size.height]);
    for (const { text, ...options } of lines) page.drawText(text, { ...options, font });
  }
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
    if (field instanceof PDFTextField) removeStackedWidgets(pdf, field);
  }

  const printable = (name: string, maxLength?: number) => {
    const value = Object.hasOwn(values, name) ? values[name] : '';
    return typeof value === 'string' ? toPrintable(value.slice(0, maxLength), supported) : '';
  };
  const features = FEATURE_BOXES[edition];
  const [featureBox, nextFeatureBox] = [features.first, features.next].map((name) =>
    form.getTextField(name),
  );

  // The play style goes ahead of the features, unless that would cut either of them short.
  let featuresDone = false;
  // One more character than the limit, for the "…" of a longer text.
  const playStyle = printable(PLAY_STYLE_FIELD, MAX_PLAY_STYLE_LENGTH + 1);
  if (playStyle.trim()) {
    const labelled = `Play Style: ${playStyle}`;
    const { tooWide } = wrapText(labelled, font, MAX_FONT_SIZE, innerSize(featureBox).width);
    const layout = tooWide
      ? null
      : layoutInBoxes(
          featureBox,
          nextFeatureBox,
          [labelled, printable(features.first)].filter(Boolean).join('\n\n'),
          font,
          // Keep all of it on the first page.
          features.nextPage ? labelled.length : 0,
        );
    if (layout) {
      setBoxes(featureBox, nextFeatureBox, layout);
      featuresDone = true;
    } else {
      drawExtraPages(pdf, printable(NAME_FIELD[edition]), playStyle, font);
    }
  }

  for (const field of form.getFields()) {
    const name = field.getName();
    if (!Object.hasOwn(values, name) || (featuresDone && name === features.first)) continue;
    const value = values[name];
    if (field instanceof PDFCheckBox) {
      if (value === true) field.check();
    } else if (field instanceof PDFTextField && typeof value === 'string') {
      const text = toPrintable(value, supported);
      // The 2024 template marks this number as multi-line, but it should fill its box.
      if (field.isMultiline() && name !== 'Current HP') {
        const continuation = name === features.first ? nextFeatureBox : undefined;
        fillTextBox(field, continuation, text, font);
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
