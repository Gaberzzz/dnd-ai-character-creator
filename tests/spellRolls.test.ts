import { describe, expect, it } from 'vitest';
import type { CharacterData } from '~/types/character';
import { castOptions, spellLevel, spellRolls, type Spell } from '~/utils/spellRolls';
import { toCharacterSpell } from '~/utils/spellLookup.server';
import { sampleCharacter } from './fixtures/sampleCharacter';
import { recorded } from './fixtures/srdSpells';

/** Wisdom 16, level 5, DC 15. */
const cleric: CharacterData = {
  ...sampleCharacter,
  classes: [{ name: 'Cleric', subclass: '', level: 5 }],
  wisdom: '16',
  spellcastingAbility: 'WIS',
  spellSaveDC: '15',
  spellAttackBonus: '+7',
};
/** As the app saves it: every spell outside its own list is marked as `none`. */
const srd = (name: string, changes: Partial<Spell> = {}): Spell => ({
  ...toCharacterSpell(recorded(name), { totalLevel: 1, spellSaveDC: '14' }),
  attackType: 'none',
  ...changes,
});
const own = (name: string, changes: Partial<Spell> = {}, c = cleric) => {
  const spell = srd(name, changes);
  return spellRolls(c, spell, spellLevel(spell, false));
};

describe('spellLevel', () => {
  it.each([
    ['3', false, 3],
    ['3rd', false, 3],
    ['9', false, 9],
    ['0', false, 0],
    ['Cantrip', false, 0],
    ['', false, null],
    ['abc', false, null],
    ['12', false, null],
    ['', true, 0],
    ['3', true, 0],
  ])('%j, cantrip %s', (level, isCantrip, expected) => {
    expect(spellLevel(srd('Bless', { level }), isCantrip)).toBe(expected);
  });
});

describe('what a spell rolls', () => {
  it.each([
    ['Inflict Wounds', { attack: '+7', damage: '3d10 necrotic' }],
    ['Moonbeam', { save: { ability: 'CON', dc: 15 }, damage: '2d10 radiant' }],
    ['Cone of Cold', { save: { ability: 'CON', dc: 15 }, damage: '8d8 cold' }],
    ['Vampiric Touch', { attack: '+7', damage: '3d6 necrotic' }],
    ['Cure Wounds', { healing: '1d8 + 3' }],
    ['Spiritual Weapon', { attack: '+7', damage: '1d8 + 3 force' }],
    ['Fireball', { save: { ability: 'DEX', dc: 15 }, damage: '8d6 fire' }],
    ['Hold Person', { save: { ability: 'WIS', dc: 15 } }],
    ['Bless', {}],
    ['Detect Magic', {}],
    ['Aid', {}],
    ['False Life', {}],
    ['Heal', { healing: '70' }],
    ['Mass Heal', { healing: '700' }],
    ['Regenerate', { healing: '4d8 + 15' }],
    ['Ice Storm', { save: { ability: 'DEX', dc: 15 }, damage: '2d8 bludgeoning + 4d6 cold' }],
    ['Flame Strike', { save: { ability: 'DEX', dc: 15 }, damage: '4d6 fire + 4d6 radiant' }],
    ['Meteor Swarm', { save: { ability: 'DEX', dc: 15 }, damage: '20d6 fire + 20d6 bludgeoning' }],
  ])('%s', (name, expected) => {
    expect(own(name)).toEqual({ notes: [], ...expected });
  });

  it('keeps damage of two types that was corrected by hand', () => {
    expect(own('Ice Storm', { damage: '3d8 bludgeoning' }).damage).toBe('3d8 bludgeoning');
  });

  it('offers no healing for other dice in the description', () => {
    const description = 'Restore order. Remove 2d8 rats, and heal the land. Roll 1d6.';
    expect(own('Bless', { name: 'Homebrew', description }).healing).toBeUndefined();
  });

  it('reads healing that the description states', () => {
    const description = 'One creature regains 2d6 hit points.';
    expect(own('Bless', { name: 'Aura of Vitality', description }).healing).toBe('2d6');
  });

  it("doesn't offer a healing amount as damage", () => {
    for (const damage of ['1d8 healing', '1d8 + 3']) {
      const rolls = own('Cure Wounds', { damage });
      expect(rolls).toEqual({ healing: '1d8 + 3', notes: [] });
    }
  });

  it('offers damage that can’t be read only for an attack or a save', () => {
    expect(own('Bless', { damage: 'see text' }).damage).toBeUndefined();
    expect(own('Bless', { damage: 'see text', attackType: 'attack' }).damage).toBe('see text');
  });

  it.each(['CHA', 'Charisma', ' charisma '])('adds the modifier of %j', (ability) => {
    const c = { ...cleric, charisma: '18', spellcastingAbility: ability };
    expect(own('Cure Wounds', {}, c)).toEqual({ healing: '1d8 + 4', notes: [] });
    expect(own('Spiritual Weapon', {}, c).damage).toBe('1d8 + 4 force');
  });

  it.each([
    ['10', '1d8', '1d8 force'],
    ['8', '1d8 - 1', '1d8 - 1 force'],
  ])('with a score of %s', (wisdom, healing, damage) => {
    const c = { ...cleric, wisdom };
    expect(own('Cure Wounds', {}, c).healing).toBe(healing);
    expect(own('Spiritual Weapon', {}, c).damage).toBe(damage);
  });

  it('says when there is no ability to add', () => {
    const c = { ...cleric, spellcastingAbility: '' };
    const notes = ['No spellcasting ability is set, so no modifier is added.'];
    expect(own('Cure Wounds', {}, c)).toEqual({ healing: '1d8', notes });
    expect(own('Spiritual Weapon', {}, c)).toMatchObject({ damage: '1d8 force', notes });
    expect(own('Heal', {}, c).notes).toEqual([]);
  });

  it('keeps both dice of Toll the Dead', () => {
    const toll = srd('Sacred Flame', { name: 'Toll the Dead', damage: '1d8 necrotic', saveDC: '' });
    expect(spellRolls(cleric, toll, 0)).toMatchObject({
      save: { ability: 'WIS', dc: 15 },
      damage: '2d8 necrotic',
      altDamage: '2d12 necrotic',
    });
  });

  it('marks spells that always hit', () => {
    const rolls = own('Magic Missile', { attackType: 'auto-hit' });
    expect(rolls).toMatchObject({ autoHit: true, damage: expect.stringContaining('d4') });
  });
});

describe('the save', () => {
  it('comes from the save field or the built-in list', () => {
    expect(own('Fireball', { saveDC: 'DEX 9' }).save).toEqual({ ability: 'DEX', dc: 15 });
    expect(own('Fireball', { saveDC: 'Dexterity' }).save).toEqual({ ability: 'DEX', dc: 15 });
    expect(own('Fireball', { saveDC: undefined }).save).toEqual({ ability: 'DEX', dc: 15 });
    const wave = { name: 'Thunderwave', saveDC: undefined };
    expect(own('Fireball', wave).save).toEqual({ ability: 'CON', dc: 15 });
  });

  it('is the DC alone when the ability isn’t known', () => {
    const homebrew: Partial<Spell> = { name: 'Homebrew', saveDC: '14', attackType: 'save' };
    expect(own('Fireball', homebrew).save).toEqual({ dc: 15 });
  });

  it('uses the saved number when the character has no DC', () => {
    const c = { ...cleric, spellSaveDC: '' };
    expect(own('Fireball', {}, c).save).toEqual({ ability: 'DEX', dc: 14 });
    expect(own('Fireball', { saveDC: 'DEX' }, c).save).toEqual({ ability: 'DEX' });
  });
});

describe('a higher slot', () => {
  const higher = (name: string, slot: number, changes: Partial<Spell> = {}) =>
    spellRolls(cleric, srd(name, changes), slot);

  it.each([
    ['Cure Wounds', 2, { healing: '2d8 + 3' }],
    ['Fireball', 5, { damage: '10d6 fire' }],
    ['Spiritual Weapon', 4, { damage: '2d8 + 3 force' }],
    ['Ice Storm', 5, { damage: '3d8 bludgeoning + 4d6 cold' }],
    ['Heal', 7, { healing: '80' }],
  ])('%s at level %i', (name, slot, expected) => {
    expect(higher(name, slot)).toMatchObject({ ...expected, notes: [] });
  });

  it('says when it does not know', () => {
    const { damage } = own('Magic Missile');
    expect(higher('Magic Missile', 2)).toMatchObject({
      damage,
      notes: ['These dice are for 1st level. See At Higher Levels.'],
    });
    expect(higher('Fireball', 4, { higherLevels: undefined })).toMatchObject({
      damage: '8d6 fire',
      notes: ['These dice are for 3rd level.'],
    });
  });

  it('says nothing without a roll, or at the spell’s own level', () => {
    expect(higher('Hold Person', 5).notes).toEqual([]);
    expect(own('Magic Missile').notes).toEqual([]);
  });
});

describe('cantrips', () => {
  const at = (name: string, level: number) => {
    const c = { ...cleric, classes: [{ name: 'Cleric', subclass: '', level }] };
    return spellRolls(c, srd(name), 0);
  };

  it('grow with the character', () => {
    expect(at('Fire Bolt', 4)).toEqual({ attack: '+7', damage: '1d10 fire', notes: [] });
    expect(at('Fire Bolt', 5).damage).toBe('2d10 fire');
  });

  it('say when the growth isn’t known', () => {
    const notes = ['This may not include what the cantrip gains at your level.'];
    expect(at('Eldritch Blast', 4).notes).toEqual([]);
    expect(at('Eldritch Blast', 5)).toMatchObject({ damage: '1d10 force', notes });
  });
});

describe('ways to cast', () => {
  const multi: CharacterData = {
    ...cleric,
    classes: [
      { name: 'Warlock', subclass: '', level: 5 },
      { name: 'Wizard', subclass: '', level: 1 },
    ],
  };
  const labels = (c: CharacterData, spell: Spell, isCantrip = false) =>
    castOptions(c, spell, isCantrip).options.map((option) => option.label);
  const NO_SLOT = 'No slot';

  it('lists what fits and is left, lowest first and pact slots last', () => {
    expect(labels(cleric, srd('Cure Wounds'))).toEqual([
      '1st level, 4 of 4 left',
      '2nd level, 3 of 3 left',
      '3rd level, 2 of 2 left',
      NO_SLOT,
    ]);
    const used = { ...cleric, usedSpellSlots: { '2': 3, '3': 1 } };
    expect(labels(used, srd('Moonbeam'))).toEqual(['3rd level, 1 of 2 left', NO_SLOT]);
    expect(labels(multi, srd('Cure Wounds'))).toEqual([
      '1st level, 2 of 2 left',
      'Pact slot, 3rd level, 2 of 2 left',
      NO_SLOT,
    ]);
  });

  it('offers the ritual only for rituals', () => {
    expect(labels(cleric, srd('Detect Magic')).slice(-2)).toEqual([
      'As a ritual, 10 minutes longer',
      NO_SLOT,
    ]);
  });

  it.each([
    [{ ...cleric, usedSpellSlots: { '3': 9 } }, '3', 'No slots of 3rd level or higher left'],
    [cleric, '4', 'No slots of 4th level or higher left'],
    [sampleNoSlots(), '1', 'This character has no spell slots'],
    [cleric, '', "This spell's level isn't known, so no slot can be chosen"],
  ])('gives the reason when no slot fits %#', (c, level, reason) => {
    const ways = castOptions(c, srd('Fireball', { level }), false);
    expect(ways.reason).toBe(reason);
    expect(ways.options.map((o) => o.label)).toEqual([NO_SLOT]);
  });

  it('asks nothing for a cantrip', () => {
    for (const [spell, isCantrip] of [
      [srd('Fire Bolt'), true],
      [srd('Fire Bolt'), false],
    ] as const) {
      expect(castOptions(cleric, spell, isCantrip)).toEqual({
        options: [{ how: { kind: 'cantrip' }, label: 'Cast' }],
      });
    }
  });

  function sampleNoSlots(): CharacterData {
    return { ...cleric, classes: [{ name: 'Fighter', subclass: 'Champion', level: 9 }] };
  }
});
