import { PDFDocument } from 'pdf-lib';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { LoaderFunctionArgs } from 'react-router';
import { loader } from '~/routes/api.pdf';
import { mapCharacterToPDF, mapCharacterToPDF2024 } from '~/utils/pdfFieldMapping';
import { buildPdfLink } from '~/utils/pdfLink';
import { sampleCaster } from './fixtures/sampleCaster';
import { sampleCharacter } from './fixtures/sampleCharacter';

const get = async (link: string) =>
  (await loader({
    request: new Request(new URL(link, 'http://localhost')),
  } as LoaderFunctionArgs)) as Response;

const readForm = async (response: Response) =>
  (await PDFDocument.load(await response.arrayBuffer())).getForm();

afterEach(() => vi.unstubAllGlobals());

describe('GET /api/pdf', () => {
  it('downloads the filled 2024 sheet, small enough for Vercel', async () => {
    const link = await buildPdfLink('2024', 'Smoke Test', mapCharacterToPDF2024(sampleCharacter));
    const response = await get(link);

    expect(response.headers.get('Content-Type')).toBe('application/pdf');
    expect(response.headers.get('Content-Disposition')).toContain(
      'attachment; filename="Smoke_Test_DnD_Sheet_2024.pdf"',
    );
    expect(Number(response.headers.get('Content-Length'))).toBeLessThan(4_500_000);
    const form = await readForm(response);
    expect(form.getTextField('Name').getText()).toBe('Smoke Test');
    expect(form.getTextField('SPEED').getText()).toBe(sampleCharacter.speed);
  });

  it('downloads the filled original sheet', async () => {
    const link = await buildPdfLink('original', 'Caster', mapCharacterToPDF(sampleCaster));
    const form = await readForm(await get(link));

    expect(form.getTextField('CharacterName').getText()).toBe(sampleCaster.characterName);
  });

  it('works in browsers that cannot compress', async () => {
    vi.stubGlobal('CompressionStream', undefined);
    const link = await buildPdfLink('original', 'Old', {
      CharacterName: 'Old',
      'Check Box 12': true,
    });
    const form = await readForm(await get(link));

    expect(form.getTextField('CharacterName').getText()).toBe('Old');
    expect(form.getCheckBox('Check Box 12').isChecked()).toBe(true);
  });

  it('replaces characters the font lacks instead of failing', async () => {
    const link = await buildPdfLink('2024', 'Đa/"龍"', { Name: 'Šōren 龍', EQUIPMENT: '−1\nrope' });
    const response = await get(link);

    expect(response.headers.get('Content-Disposition')).toContain(
      `filename*=UTF-8''${encodeURIComponent('Đa龍_DnD_Sheet_2024.pdf')}`,
    );
    const form = await readForm(response);
    expect(form.getTextField('Name').getText()).toBe('Šoren ?');
    expect(form.getTextField('EQUIPMENT').getText()).toBe('-1\nrope');
  });

  it('keeps the link short enough with every long field full', async () => {
    const words = Array.from({ length: 400 }, (_, i) => `word${(i * 7919) % 1000}`).join(' ');
    const fields = mapCharacterToPDF2024({
      ...sampleCaster,
      personalityTraits: words,
      ideals: words,
      bonds: words,
      flaws: words,
      equipment: words,
      featuresAndTraits: words,
      languages: words,
      weaponProficiencies: words,
      toolProficiencies: words,
      features: [{ name: 'Feature', description: words }],
    });

    expect((await buildPdfLink('2024', 'Long', fields)).length).toBeLessThan(13_000);
  });

  it.each(['/api/pdf', '/api/pdf?edition=2024&data=nope', '/api/pdf?edition=x&raw=e30'])(
    'rejects %s',
    async (link) => {
      expect((await get(link)).status).toBe(400);
    },
  );
});
