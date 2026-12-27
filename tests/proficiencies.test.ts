import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import ProficienciesSection from '~/components/character-sheet/ProficienciesSection';
import type { CharacterData } from '~/types/character';
import { parseCharacter } from '~/utils/characterStore';
import { readProficiencies } from '~/utils/proficiencies';
import { sampleCaster } from './fixtures/sampleCaster';
import { sampleCharacter } from './fixtures/sampleCharacter';

describe('readProficiencies', () => {
  it.each([
    [
      ['light', 'shields'],
      ['light', 'shields'],
    ],
    [
      ['Light armor', 'Medium Armor', 'Shield'],
      ['light', 'medium', 'shields'],
    ],
    ['All armor, shields', ['light', 'medium', 'heavy', 'shields']],
    [[], []],
  ])('reads armor %j', (input, expected) => {
    expect(readProficiencies({ armorTraining: input }).armorTraining).toEqual(expected);
  });

  it('accepts lists for texts and a text for a list', () => {
    expect(readProficiencies({ languages: ['Common', 'Elvish'], attunedItems: 'Ring, ' })).toEqual({
      languages: 'Common, Elvish',
      attunedItems: ['Ring'],
    });
  });

  it('leaves out missing, blank and damaged values', () => {
    const damaged = { size: 3, languages: ' ', armorTraining: ['cloth'], attunedItems: { a: 1 } };
    expect(readProficiencies(damaged)).toEqual({});
  });
});

describe('parseCharacter', () => {
  it('keeps recorded proficiencies and drops damaged ones', () => {
    expect(parseCharacter(sampleCaster)).toMatchObject({
      character: {
        languages: sampleCaster.languages,
        armorTraining: ['light'],
        attunedItems: sampleCaster.attunedItems,
      },
    });
    const parsed = parseCharacter({ ...sampleCharacter, attunedItems: 5, armorTraining: null });
    expect(parsed.ok && parsed.character).not.toHaveProperty('attunedItems');
    expect(parsed.ok && parsed.character).not.toHaveProperty('armorTraining');
  });
});

describe('ProficienciesSection', () => {
  const render = (character: CharacterData, isEditing: boolean) =>
    renderToStaticMarkup(
      createElement(ProficienciesSection, { character, isEditing, handleCharacterChange() {} }),
    );

  it('shows what is recorded, or how to add it', () => {
    expect(render(sampleCaster, false)).toContain('Undercommon');
    expect(render(sampleCharacter, false)).toContain('None recorded');
  });

  it('can be filled in on an older character', () => {
    const html = render(sampleCharacter, true);
    expect(html.match(/type="checkbox"/g)).toHaveLength(4);
    for (const label of ['Weapons', 'Tools', 'Languages']) {
      expect(html).toContain(`aria-label="${label}"`);
    }
  });
});
