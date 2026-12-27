import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import CharacterSheetHeader from '~/components/character-sheet/CharacterSheetHeader';
import type { CharacterClass } from '~/types/character';
import { sampleCharacter } from './fixtures/sampleCharacter';

const cls = (name: string, level: number): CharacterClass => ({ name, subclass: '', level });

/** The Level Up button's opening tag, or undefined when the header doesn't show it. */
function render({
  classes = [cls('Ranger', 3)],
  isEditing = false,
  onLevelUp = vi.fn() as (() => void) | null,
} = {}) {
  const html = renderToStaticMarkup(
    createElement(CharacterSheetHeader, {
      character: { ...sampleCharacter, classes },
      isEditing,
      startEditing: vi.fn(),
      saveEditing: vi.fn(),
      cancelEditing: vi.fn(),
      setCharacter: vi.fn(),
      pdfVersion: '2024',
      setPdfVersion: vi.fn(),
      onLevelUp: onLevelUp ?? undefined,
      fileInputRef: { current: null },
      exportToPDF: vi.fn(),
      exportToJSON: vi.fn(),
      importFromJSON: vi.fn(),
      handleCharacterChange: vi.fn(),
      handleLongRest: vi.fn(),
    }),
  );
  const button = html.match(/<button[^>]*>(?:(?!<\/button>).)*Level Up<\/button>/)?.[0];
  return { html, tag: button?.match(/^<button[^>]*>/)?.[0] };
}

describe('Level Up button', () => {
  it.each([[3], [19]])('is enabled at level %i', (level) => {
    const { html, tag } = render({ classes: [cls('Ranger', level)] });
    expect(tag).toBeDefined();
    expect(tag).not.toContain('disabled=""');
    expect(html).not.toContain('Maximum level reached');
  });

  it('is hidden in edit mode', () => {
    expect(render({ isEditing: true }).tag).toBeUndefined();
  });

  it('is hidden when the sheet has no level-up handler', () => {
    expect(render({ onLevelUp: null }).tag).toBeUndefined();
  });

  it.each([
    ['one class at 20', [cls('Ranger', 20)]],
    ['two classes at 10', [cls('Ranger', 10), cls('Rogue', 10)]],
  ])('is disabled, with the reason, for %s', (_case, classes) => {
    const { html, tag } = render({ classes });
    expect(tag).toContain('disabled=""');
    expect(html).toContain('Maximum level reached');
  });
});
