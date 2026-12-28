import { describe, expect, it } from 'vitest';
import type { CharacterClass } from '~/types/character';
import { calculateSpellSlots } from '~/utils/characterUtils';
import { sampleCharacter } from './fixtures/sampleCharacter';

const slots = (...classes: CharacterClass[]) =>
  calculateSpellSlots({ ...structuredClone(sampleCharacter), classes }).slots.filter(Boolean);
const cls = (name: string, level: number, subclass = ''): CharacterClass => ({
  name,
  subclass,
  level,
});

describe('calculateSpellSlots', () => {
  it('follows the Ranger and Paladin tables for a single class', () => {
    expect(slots(cls('Ranger', 1))).toEqual([]);
    expect(slots(cls('Ranger', 2))).toEqual([2]);
    expect(slots(cls('Ranger', 3))).toEqual([3]);
    expect(slots(cls('Ranger', 5))).toEqual([4, 2]);
    expect(slots(cls('Paladin', 9))).toEqual([4, 3, 2]);
    expect(slots(cls('Paladin', 20))).toEqual([4, 3, 3, 3, 2]);
  });

  it('follows the Eldritch Knight table for a single class', () => {
    expect(slots(cls('Fighter', 2, 'Eldritch Knight'))).toEqual([]);
    expect(slots(cls('Fighter', 3, 'Eldritch Knight'))).toEqual([2]);
    expect(slots(cls('Fighter', 4, 'Eldritch Knight'))).toEqual([3]);
    expect(slots(cls('Fighter', 7, 'Eldritch Knight'))).toEqual([4, 2]);
    expect(slots(cls('Fighter', 20, 'Eldritch Knight'))).toEqual([4, 3, 3, 1]);
  });

  it('rounds half casters down on the multiclass table', () => {
    // Ranger 3 counts as 1, Wizard 1 as 1: caster level 2.
    expect(slots(cls('Ranger', 3), cls('Wizard', 1))).toEqual([3]);
  });

  it('keeps a single-class table beside Pact Magic', () => {
    expect(slots(cls('Paladin', 3), cls('Warlock', 2))).toEqual([3]);
  });
});
