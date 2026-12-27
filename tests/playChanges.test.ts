import { describe, expect, it } from 'vitest';
import type { CharacterData } from '~/types/character';
import {
  applyDamage,
  applyHealing,
  changeSorceryPoints,
  changeSpellSlot,
  longRest,
  setTempHp,
  spendHitDie,
} from '~/utils/playChanges';
import { sampleCaster } from './fixtures/sampleCaster';
import { sampleCharacter } from './fixtures/sampleCharacter';

const withHp = (current: string, temp = '0'): CharacterData =>
  Object.freeze({ ...sampleCharacter, currentHitPoints: current, temporaryHitPoints: temp });
const hp = (c: CharacterData) => [c.currentHitPoints, c.temporaryHitPoints];

describe('damage and healing', () => {
  it.each([
    ['without temporary hit points', '28', '0', 7, ['21', '0']],
    ['absorbed entirely', '28', '10', 7, ['28', '3']],
    ['absorbed in part', '28', '5', 7, ['26', '0']],
    ['past zero', '4', '2', 50, ['0', '0']],
    ['with a blank temporary value', '28', '', 7, ['21', '0']],
  ])('applies damage %s', (_case, current, temp, amount, expected) => {
    expect(hp(applyDamage(withHp(current, temp), amount))).toEqual(expected);
  });

  it('heals up to the maximum', () => {
    expect(hp(applyHealing(withHp('10'), 3))).toEqual(['13', '0']);
    expect(hp(applyHealing(withHp('27'), 30))).toEqual(['28', '0']);
  });

  it.each([0, -3, NaN])('ignores an amount of %s', (amount) => {
    const c = withHp('10', '2');
    expect(applyDamage(c, amount)).toBe(c);
    expect(applyHealing(c, amount)).toBe(c);
  });

  it.each([
    [5, '5'],
    [-2, '0'],
    [NaN, '0'],
    [3.9, '3'],
  ])('sets temporary hit points from %s to %s', (value, expected) => {
    expect(setTempHp(withHp('10'), value).temporaryHitPoints).toBe(expected);
  });
});

describe('resources', () => {
  it('spends a hit die and heals', () => {
    const once = spendHitDie(withHp('10'), 10, 6);
    const twice = spendHitDie(once, 10, 40);
    expect([once.currentHitPoints, once.spentHitDice]).toEqual(['16', { '10': 1 }]);
    expect([twice.currentHitPoints, twice.spentHitDice]).toEqual(['28', { '10': 2 }]);
  });

  it('keeps used spell slots between 0 and the total', () => {
    // The caster has 4 first-level slots and 2 pact slots.
    expect(changeSpellSlot(sampleCaster, '1', 1).usedSpellSlots).toEqual({ '1': 1 });
    expect(changeSpellSlot(sampleCaster, '1', 99).usedSpellSlots).toEqual({ '1': 4 });
    expect(changeSpellSlot(sampleCaster, '1', -1).usedSpellSlots).toEqual({ '1': 0 });
    expect(changeSpellSlot(sampleCaster, 'warlock', 99).usedSpellSlots).toEqual({ warlock: 2 });
  });

  it('keeps used sorcery points between 0 and the total', () => {
    const spent = changeSorceryPoints(sampleCaster, 2);
    expect(spent.usedSorceryPoints).toBe(2);
    expect(changeSorceryPoints(spent, -9).usedSorceryPoints).toBe(0);
    expect(changeSorceryPoints(sampleCaster, 999).usedSorceryPoints).toBeLessThan(20);
  });

  it('restores everything on a long rest', () => {
    const tired = {
      ...withHp('3', '4'),
      spentHitDice: { '10': 2 },
      usedSpellSlots: { '1': 2 },
      usedSorceryPoints: 3,
    };
    expect(longRest(tired)).toMatchObject({
      currentHitPoints: '28',
      temporaryHitPoints: '0',
      spentHitDice: {},
      usedSpellSlots: {},
      usedSorceryPoints: 0,
    });
  });
});
