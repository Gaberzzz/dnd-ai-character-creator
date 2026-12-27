import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import PlayStyleSection from '~/components/character-sheet/PlayStyleSection';

const render = (playStyle: string | undefined, isEditing: boolean) =>
  renderToStaticMarkup(createElement(PlayStyleSection, { playStyle, isEditing, onChange() {} }));

describe('PlayStyleSection in view mode', () => {
  it('shows the heading and the full text', () => {
    const html = render('Shoot from hiding.\nThen move.', false);
    expect(html).toContain('Play Style</h3>');
    expect(html).toContain('Shoot from hiding.\nThen move.');
    expect(html).not.toContain('<textarea');
  });

  it.each([[undefined], [''], ['  ']])('shows nothing for %j', (playStyle) => {
    expect(render(playStyle, false)).toBe('');
  });

  it('shows HTML in the text as plain text', () => {
    expect(render('<b>x</b>', false)).toContain('&lt;b&gt;x&lt;/b&gt;');
  });
});

describe('PlayStyleSection in edit mode', () => {
  it('shows a labelled text box holding the text', () => {
    const html = render('Shoot from hiding.', true);
    expect(html).toContain('Play Style</h3>');
    expect(html).toMatch(
      /<textarea[^>]*aria-label="Play Style"[^>]*>Shoot from hiding\.<\/textarea>/,
    );
  });

  it('shows an empty text box when there is no play style', () => {
    expect(render(undefined, true)).toMatch(/<textarea[^>]*><\/textarea>/);
  });
});
