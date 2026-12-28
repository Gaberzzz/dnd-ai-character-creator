import { describe, expect, it } from 'vitest';
import type { CharacterData } from '~/types/character';
import { diffCharacters } from '~/utils/characterDiff';
import { sampleCaster } from './fixtures/sampleCaster';
import { sampleCharacter } from './fixtures/sampleCharacter';

const diff = (change: Partial<CharacterData>, from = sampleCharacter) =>
  diffCharacters(from, { ...from, ...change });

describe('diffCharacters', () => {
  it('finds nothing between equal characters', () => {
    expect(diffCharacters(sampleCaster, structuredClone(sampleCaster))).toEqual([]);
  });

  // `class`, `subclass` and `level` only repeat what is in `classes`.
  it.each(Object.keys(sampleCaster))('notices a change to %s', (field) => {
    const value = sampleCaster[field as keyof CharacterData];
    let changed: unknown = `${String(value)}!`;
    if (Array.isArray(value)) changed = value.slice(1);
    else if (typeof value === 'object') changed = { stealth: { proficient: true, value: '+99' } };
    expect(diff({ [field]: changed }, sampleCaster).length).toBeGreaterThan(0);
  });

  it('notices a change to any part of a list entry', () => {
    const [spell, ...rest] = sampleCaster.spells;
    for (const field of Object.keys(spell).filter((k) => k !== 'name')) {
      const changes = diff({ spells: [{ ...spell, [field]: 'new' }, ...rest] }, sampleCaster);
      expect(changes, field).toHaveLength(1);
      expect(changes[0].after).toBe('new');
    }
  });

  it('puts a field it does not know under Other', () => {
    const after = { ...sampleCharacter, homebrewLuck: 3 };
    expect(diffCharacters(sampleCharacter, after)).toEqual([
      { group: 'Other', label: 'Homebrew luck', after: '3' },
    ]);
  });

  it('shows old and new values, in the order of the groups', () => {
    expect(
      diff({
        hitPointMaximum: '36',
        classes: [
          { name: 'Ranger', subclass: 'Hunter', level: 4, description: '' },
          { name: 'Rogue', subclass: '', level: 1 },
        ],
      }),
    ).toEqual([
      { group: 'Class and level', label: 'Ranger: Level', before: '3', after: '4' },
      { group: 'Class and level', label: 'Rogue', after: 'level 1' },
      { group: 'Hit points', label: 'Maximum hit points', before: '28', after: '36' },
    ]);
  });

  it('lists added, removed and changed entries by name, ignoring case', () => {
    const attacks = [
      { name: 'longbow', atkBonus: '+6', damage: '1d8 + 3 piercing' },
      { name: 'Dagger', atkBonus: '+5', damage: '1d4 + 3' },
    ];
    const changes = diff({ attacks, features: [] });
    expect(changes).toContainEqual({
      group: 'Attacks',
      label: 'longbow: Atk bonus',
      before: '+5',
      after: '+6',
    });
    expect(changes).toContainEqual({ group: 'Attacks', label: 'Dagger', after: '+5, 1d4 + 3' });
    expect(changes).toContainEqual({
      group: 'Features and feats',
      label: 'Favored Enemy',
      before: 'Beasts.',
    });
  });

  it('shows spell slots, which have no field of their own', () => {
    const classes = [{ name: 'Ranger', subclass: 'Hunter', level: 5, description: '' }];
    const changes = diff({ classes });
    expect(changes).toContainEqual({
      group: 'Spells',
      label: '1st-level spell slots',
      before: '3',
      after: '4',
    });
    expect(changes).toContainEqual({ group: 'Spells', label: '2nd-level spell slots', after: '2' });
  });

  it('leaves out a recorded bonus when the total is the same', () => {
    const skills = { stealth: { proficient: true, value: '+5', bonus: 1 } };
    expect(diff({ skills })).toEqual([]);
    expect(diff({ skills: { stealth: { proficient: false, value: '+5' } } })).toHaveLength(1);
  });

  it('treats a missing edition as 2024', () => {
    expect(diff({ rulesEdition: '2024' })).toEqual([]);
    expect(diff({ rulesEdition: '2014' })).toEqual([
      { group: 'Class and level', label: 'Rules', before: '2024', after: '2014' },
    ]);
  });
});
