export type PdfEdition = '2024' | 'original';
export type PdfFields = Record<string, string | boolean | undefined>;

/**
 * The play style's place in PdfFields. No template has a field with this name: the server decides
 * where the text goes.
 */
export const PLAY_STYLE_FIELD = 'Play Style';
export const MAX_PLAY_STYLE_LENGTH = 2000;

/** Vercel refuses URLs over 14 KB. The field mapping caps each field, so real characters fit. */
const MAX_LINK_LENGTH = 13_000;

async function deflate(bytes: Uint8Array<ArrayBuffer>): Promise<Uint8Array> {
  const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

function toBase64Url(bytes: Uint8Array): string {
  const binary = Array.from(bytes, (byte) => String.fromCharCode(byte)).join('');
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * A link to the filled-in sheet, with the field values in the link itself. It has to work as a
 * plain GET: Android browsers may hand the address to a download manager that knows nothing else.
 */
export async function buildPdfLink(
  edition: PdfEdition,
  characterName: string,
  fields: PdfFields,
): Promise<string> {
  const filled = Object.fromEntries(Object.entries(fields).filter(([, value]) => value));
  const json = new TextEncoder().encode(JSON.stringify(filled));
  const params = new URLSearchParams({ edition, name: characterName.slice(0, 100) });
  // Safari before 16.4 can't compress.
  if (typeof CompressionStream === 'undefined') params.set('raw', toBase64Url(json));
  else params.set('data', toBase64Url(await deflate(json)));

  const link = `/api/pdf?${params}`;
  if (link.length > MAX_LINK_LENGTH) throw new Error('This character has too much text for a PDF');
  return link;
}

/**
 * Like buildPdfLink, but leaves out the play style if the link is too long with it. That takes a
 * browser that can't compress.
 */
export async function buildSheetLink(
  edition: PdfEdition,
  characterName: string,
  fields: PdfFields,
): Promise<{ link: string; playStyleLeftOut: boolean }> {
  try {
    return { link: await buildPdfLink(edition, characterName, fields), playStyleLeftOut: false };
  } catch (error) {
    if (!fields[PLAY_STYLE_FIELD]) throw error;
    const rest = { ...fields, [PLAY_STYLE_FIELD]: undefined };
    return { link: await buildPdfLink(edition, characterName, rest), playStyleLeftOut: true };
  }
}
