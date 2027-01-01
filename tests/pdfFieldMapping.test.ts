import { describe, expect, it } from 'vitest';
import type { CharacterData } from '~/types/character';
import { mapCharacterToPDF, mapCharacterToPDF2024 } from '~/utils/pdfFieldMapping';
import { PLAY_STYLE_FIELD } from '~/utils/pdfLink';
import { INITIATIVE, withInitiative } from './fixtures/initiative';
import { sampleCaster } from './fixtures/sampleCaster';
import { sampleCharacter, withoutClasses } from './fixtures/sampleCharacter';
import { recorded } from './fixtures/srdSpells';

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

const spell = (name: string, level: string, extra = {}): CharacterData['spells'][number] => ({
  name,
  level,
  school: '',
  castingTime: '1 action',
  range: '120 feet',
  duration: 'Instantaneous',
  description: '',
  ...extra,
});

/** A level 5 wizard, out of level order and with some resources used. */
const wizard: CharacterData = {
  ...sampleCharacter,
  classes: [{ name: 'Wizard', subclass: 'Evoker', level: 5 }],
  intelligence: '16',
  spellcastingAbility: 'Intelligence',
  spellSaveDC: '14',
  spellAttackBonus: '+6',
  skills: { perception: { proficient: true, value: '+5' } },
  savingThrows: { wisdom: { proficient: true, value: '+5' } },
  usedSpellSlots: { '1': 2 },
  spentHitDice: { '6': 2 },
  cantrips: [
    spell('Fire Bolt', '0', { damage: '2d10 fire' }),
    spell('Sacred Flame', '0', { damage: '2d8 radiant', saveDC: 'DEX 13' }),
    spell('Mage Hand', '0'),
  ],
  spells: [
    spell('Fireball', '3', {
      damage: '8d6 fire',
      saveDC: 'DEX 14',
      components: 'V, S, M (a tiny ball of guano)',
    }),
    spell('Homebrew', ''),
    spell('Detect Magic', '1', {
      castingTime: '1 bonus action',
      duration: 'Concentration, up to 10 minutes',
      concentration: true,
      ritual: true,
      components: 'V, S',
    }),
  ],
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

  it('cuts an over-long name after 255 characters', () => {
    const data = mapCharacterToPDF({ ...sampleCharacter, characterName: 'x'.repeat(300) });

    expect(data.CharacterName).toBe(`${'x'.repeat(255)}…`);
  });

  it('lists spells under their level, with slots', () => {
    const data = mapCharacterToPDF(wizard);

    expect(data).toMatchObject({
      'Spells 1014': 'Fire Bolt',
      'Spells 1016': 'Sacred Flame',
      'Spells 1015': 'Detect Magic',
      'Spells 1048': 'Fireball',
      'SlotsTotal 19': '4',
      'SlotsRemaining 19': '2',
      HD: '3d6',
      AttacksSpellcasting: 'Other spells: Homebrew',
    });
  });

  it('marks saves beside the save, not in the death saves', () => {
    const data = mapCharacterToPDF({
      ...sampleCharacter,
      savingThrows: { constitution: { proficient: true, value: '+4' } },
    });

    expect(data['Check Box 19']).toBe(true);
    for (let n = 12; n <= 17; n++) expect(data[`Check Box ${n}`]).toBeUndefined();
  });

  it('names only the classes that cast spells', () => {
    expect(mapCharacterToPDF(multiclass)['Spellcasting Class 2']).toBe('Wizard');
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
      'XP Points': '900',
      'STR SCORE': '12',
      'DEX SCORE': '16',
      'CON SCORE': '14',
      'INT SCORE': '10',
      'WIS SCORE': '15',
      'CHA SCORE': '8',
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

  it('puts features in the box for their category', () => {
    const data = mapCharacterToPDF2024({
      ...sampleCharacter,
      features: [
        { name: 'Rage', description: 'Angry.', category: 'class' },
        { name: 'Darkvision', description: 'Sees.', category: 'racial' },
        { name: 'Alert', description: 'Quick.', category: 'feat' },
        { name: 'Wanderer', description: 'Maps.', category: 'background' },
        { name: 'Boon', description: 'Odd.', category: 'custom feature' },
      ],
    });

    expect(data['CLASS FEATURES 1']).toBe('Rage: Angry.\n\nBoon: Odd.');
    expect(data['SPECIES TRAITS']).toBe('Darkvision: Sees.');
    expect(data.FEATS).toBe('Alert: Quick.\n\nWanderer: Maps.');
  });

  it('keeps ideals, bonds, flaws and alignment in the personality box', () => {
    expect(mapCharacterToPDF2024(sampleCharacter).PERSONALITY).toBe(
      'Traits: Quiet.\nIdeals: Freedom.\nBonds: The forest.\nFlaws: Distrustful.\nAlignment: Neutral Good',
    );
  });

  it('leaves proficiencies the app does not store empty', () => {
    const data = mapCharacterToPDF2024(sampleCharacter);
    for (const field of ['WEAPON PROF', 'TOOL PROF', 'LANGUAGES']) expect(data[field]).toBeFalsy();
  });

  it('fills the spell table in level order with details', () => {
    const data = mapCharacterToPDF2024(wizard);

    expect(data).toMatchObject({
      'SPELL LEVEL': '0',
      'SPELL NAME': 'Fire Bolt',
      // Row 4: Detect Magic
      'SPELL LEVEL4': '1',
      'SPELL NAME4': 'Detect Magic',
      'CASTING TIME4': 'Bonus',
      RANGE4: '120 ft',
      'SPELL NOTES2': '10 min',
      'Check Box70': true,
      'Check Box71': true,
      'Check Box72': false,
      // Row 5: Fireball
      'SPELL LEVEL3': '3',
      'SPELL NAME3': 'Fireball',
      'SPELL NOTES3': '8d6 fire, DEX save',
      'Check Box73': false,
      'Check Box75': true,
      // Row 6: a spell of unknown level is not a cantrip
      'SPELL LEVEL2': '',
      'SPELL NAME2': 'Homebrew',
    });
  });

  it('fills slots, spent hit dice, the casting modifier and damage cantrips', () => {
    expect(mapCharacterToPDF2024(wizard)).toMatchObject({
      'LVL1 TOTAL': '4',
      'LVL3 TOTAL': '2',
      'Check Box52': true,
      'Check Box46': true,
      'Spent HD': '2d6',
      'SPELLCASTING MOD': '+3',
      'NAME - WEAPON 2': 'Fire Bolt',
      'BONUS/DC - WEAPON 2': '+6',
      'DAMAGE/TYPE - WEAPON 2': '2d10 fire',
      'NAME - WEAPON 3': 'Sacred Flame',
      'BONUS/DC - WEAPON 3': 'DC 14',
      'NOTES - WEAPON 3': 'DEX save, 120 ft',
    });
    expect(mapCharacterToPDF2024(wizard)['Check Box40']).toBeUndefined();
  });

  it('moves a note in brackets from the damage to the Notes column', () => {
    const fields = mapCharacterToPDF2024({
      ...sampleCharacter,
      attacks: [
        { name: 'Longsword', atkBonus: '+5', damage: '1d8 + 3 slashing (+2 while raging)' },
        { name: 'Dagger', atkBonus: '+5', damage: '1d4 + 3 piercing' },
      ],
    });
    expect(fields).toMatchObject({
      'DAMAGE/TYPE - WEAPON 1': '1d8 + 3 slashing',
      'NOTES - WEAPON 1': '+2 while raging',
      'DAMAGE/TYPE - WEAPON 2': '1d4 + 3 piercing',
      'NOTES - WEAPON 2': '',
    });
    // The original sheet has no Notes column, so the note stays with the damage there.
    expect(
      mapCharacterToPDF({
        ...sampleCharacter,
        attacks: [{ name: 'Longsword', atkBonus: '+5', damage: '1d8 + 3 slashing (+2 raging)' }],
      })['Wpn1 Damage'],
    ).toBe('1d8 + 3 slashing (+2 raging)');
  });

  it('says how many spells did not fit', () => {
    // 3 cantrips and 45 spells in 30 rows; the bottom row is numbered 26.
    expect(mapCharacterToPDF2024(sampleCaster)['SPELL NAME26']).toBe('+ 19 more spells');
  });
});

describe('both sheets', () => {
  it('adds the Perception bonus to passive Perception once, proficient or not', () => {
    expect(mapCharacterToPDF(wizard).Passive).toBe('15');
    expect(mapCharacterToPDF2024(wizard)['PASSIVE PERCEPTION']).toBe('15');
    const jackOfAllTrades = {
      ...wizard,
      skills: { perception: { proficient: false, value: '+3' } },
    };
    expect(mapCharacterToPDF(jackOfAllTrades).Passive).toBe('13');
  });

  it('does not change the character', () => {
    const before = structuredClone(wizard);
    mapCharacterToPDF(wizard);
    mapCharacterToPDF2024(wizard);
    expect(wizard).toEqual(before);
  });
});

describe.each([
  ['original', mapCharacterToPDF],
  ['2024', mapCharacterToPDF2024],
])('play style in the %s mapping', (_, mapFields) => {
  const playStyleFor = (playStyle?: string) =>
    mapFields({ ...sampleCharacter, playStyle })[PLAY_STYLE_FIELD];

  it('is trimmed at the ends and keeps its line breaks', () => {
    expect(playStyleFor(' \nHide.\n\nThen shoot. \n')).toBe('Hide.\n\nThen shoot.');
  });

  it('is sent whole up to 2,000 characters', () => {
    const text = 'word '.repeat(400).slice(0, 1999) + '.';
    expect(text).toHaveLength(2000);
    expect(playStyleFor(text)).toBe(text);
  });

  it('is cut between words when it is longer, ending in "…"', () => {
    const cut = playStyleFor('word '.repeat(500)) as string;
    expect(cut).toMatch(/word…$/);
    expect(cut.length).toBeGreaterThan(1900);
    expect(cut.length).toBeLessThanOrEqual(2001);
  });

  it.each([[undefined], [''], ['  \n']])('is left out when it is %j', (playStyle) => {
    expect(mapFields({ ...sampleCharacter, playStyle })).not.toHaveProperty([PLAY_STYLE_FIELD]);
  });

  it('changes no other field', () => {
    const { [PLAY_STYLE_FIELD]: sent, ...rest } = mapFields({ ...sampleCaster, playStyle: 'Hide' });
    expect(sent).toBe('Hide');
    expect(rest).toEqual(mapFields({ ...sampleCaster, playStyle: undefined }));
  });
});

describe('initiative', () => {
  it.each(INITIATIVE)('matches the sheet: %s', (_situation, dexterity, text, bonus, total) => {
    const character = withInitiative(dexterity, text, bonus);
    const expected = total >= 0 ? `+${total}` : String(total);
    expect(mapCharacterToPDF(character).Initiative).toBe(expected);
    expect(mapCharacterToPDF2024(character).init).toBe(expected);
  });
});

describe('status during play', () => {
  it.each([mapCharacterToPDF, mapCharacterToPDF2024])('is in neither PDF', (map) => {
    const plain = { ...sampleCharacter, currentHitPoints: '0' };
    const status: CharacterData = {
      ...plain,
      deathSaves: { successes: 1, failures: 2 },
      conditions: ['prone'],
      exhaustion: 2,
      inspiration: true,
    };
    expect(map({ ...status, class: '' })).toEqual(map({ ...plain, class: '' }));
    const up = { ...sampleCharacter, class: '' };
    const concentratingOn = { spell: 'Bless', level: 1, saves: [5] };
    expect(map({ ...up, concentratingOn })).toEqual(map(up));
  });
});

describe('cantrip damage', () => {
  const description = recorded('Fire Bolt').desc!.join(' ');
  const saved = (damage: string): CharacterData => ({
    ...wizard,
    cantrips: [spell('Fire Bolt', '0', { damage, description })],
  });

  it.each([mapCharacterToPDF, mapCharacterToPDF2024])('follows the level in both PDFs', (map) => {
    const fields = map({ ...saved('1d10 fire'), class: '' });
    expect(fields).toEqual(map({ ...saved('2d10 fire'), class: '' }));
    expect(JSON.stringify(fields)).toContain('2d10 fire');
    expect(JSON.stringify(fields)).not.toContain('1d10 fire');
  });

  it('is in the Actions row and the spell notes', () => {
    const fields = Object.values(mapCharacterToPDF2024(saved('1d10 fire')));
    expect(fields.filter((value) => /^2d10 fire/.test(String(value)))).toHaveLength(2);
  });

  it('stays as it is when it was typed by hand', () => {
    const fields = JSON.stringify(mapCharacterToPDF2024(saved('1d10+4 fire')));
    expect(fields).toContain('1d10+4 fire');
  });
});
