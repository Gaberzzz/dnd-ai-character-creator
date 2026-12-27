import type { LoaderFunction } from 'react-router';
import { fillCharacterPdf, pdfFilename, readPdfFields } from '../utils/characterPdf.server';

export const loader: LoaderFunction = async ({ request }) => {
  const params = new URL(request.url).searchParams;
  const edition = params.get('edition');
  const fields = readPdfFields(params);
  if ((edition !== '2024' && edition !== 'original') || !fields) {
    return Response.json({ error: 'Invalid PDF link' }, { status: 400 });
  }

  const pdf = await fillCharacterPdf(edition, fields);
  const filename = pdfFilename(params.get('name') ?? '', edition);
  const asciiName = filename.replace(/[^\x20-\x7e]/g, '_');
  return new Response(pdf, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Length': String(pdf.byteLength),
      'Content-Disposition': `attachment; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(filename)}`,
      'Cache-Control': 'private, no-store',
    },
  });
};
