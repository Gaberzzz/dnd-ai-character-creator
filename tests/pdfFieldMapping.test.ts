import { describe, expect, it } from 'vitest';
import type { CharacterData } from '~/types/character';
import { mapCharacterToPDF, mapCharacterToPDF2024 } from '~/utils/pdfFieldMapping';
import { sampleCharacter, withoutClasses } from './fixtures/sampleCharacter';

const multiclass: CharacterData = {
  ...sampleCharacter,
  classes: [
    { name: 'Fighter', subclass: 'Champion', level: 3 },
    { name: 'Wizard', subclass: '', level: 2 },
  ],
};

const singleClass: CharacterData = {
  ...withoutClasses(),
  class: 'Ranger',
  subclass: 'Hunter',
  level: '3',
};

const abilityFields = {
  STR: '12',
  DEX: '16',
  CON: '14',
  INT: '10',
  WIS: '15',
  CHA: '8',
};

describe('mapCharacterToPDF (original sheet)', () => {
  it('fills the main fields from the character', () => {
    const data = mapCharacterToPDF(sampleCharacter);

    expect(data).toMatchObject({
      CharacterName: 'Smoke Test',
      PlayerName: 'Tester',
      'Race ': 'Elf', // the PDF field name has a trailing space
      Background: 'Outlander',
      Alignment: 'Neutral Good',
      XP: '900',
      ...abilityFields,
    });
  });

  it('writes every class and the total level for a multiclass character', () => {
    expect(mapCharacterToPDF(multiclass).ClassLevel).toBe(
      'Fighter (Champion) 3 / Wizard 2 • Level 5',
    );
  });

  it('writes the old single-class form', () => {
    expect(mapCharacterToPDF(singleClass).ClassLevel).toBe('Ranger (Hunter) 3');
  });

  it('cuts an over-long name to 255 characters', () => {
    const data = mapCharacterToPDF({ ...sampleCharacter, characterName: 'x'.repeat(300) });

    expect(data.CharacterName).toBe('x'.repeat(255));
  });
});

describe('mapCharacterToPDF2024 (2024 sheet)', () => {
  it('fills the main fields from the character', () => {
    const data = mapCharacterToPDF2024(sampleCharacter);

    expect(data).toMatchObject({
      Name: 'Smoke Test',
      Class: 'Ranger',
      Level: '3',
      Subclass: 'Hunter',
      Background: 'Outlander',
      Species: 'Elf',
      Alignment: 'Neutral Good',
      'XP Points': '900',
      ...abilityFields,
    });
  });

  it('joins classes and adds up levels for a multiclass character', () => {
    expect(mapCharacterToPDF2024(multiclass)).toMatchObject({
      Class: 'Fighter / Wizard',
      Level: '5',
      Subclass: 'Champion',
    });
  });

  it('reads the old single-class fields', () => {
    expect(mapCharacterToPDF2024(singleClass)).toMatchObject({
      Class: 'Ranger',
      Level: '3',
      Subclass: 'Hunter',
    });
  });
});
