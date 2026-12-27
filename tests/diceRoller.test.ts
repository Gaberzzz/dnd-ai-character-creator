import { describe, expect, it, vi } from 'vitest';
import {
  calculateAbilityModifier,
  calculateProficiencyBonus,
  parseDamageFormula,
  rollCustomFormula,
  rollAbilityCheck,
  rollSavingThrow,
  rollSkillCheck,
  rollAttack,
} from '~/utils/diceRoller';

describe('rollCustomFormula', () => {
  it.each([
    ['2d6+3', [4, 4], 11],
    ['d20', [11], 11],
    ['1d8-1', [5], 4],
  ])('rolls %s with a fixed random source', (formula, rolls, total) => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);

    const result = rollCustomFormula(formula);

    expect(result?.rolls).toEqual(rolls);
    expect(result?.total).toBe(total);
  });

  it('adds every die and the modifier into the total', () => {
    const result = rollCustomFormula('4d6+2');

    expect(result?.total).toBe(result!.rolls.reduce((a, b) => a + b, 0) + 2);
  });

  it.each(['abc', '0d6', '1d1', '101d6', '1d1001', '2d6+', ''])('refuses %j', (formula) => {
    expect(rollCustomFormula(formula)).toBeNull();
  });

  it('keeps every die between 1 and its number of sides', () => {
    for (let i = 0; i < 200; i++) {
      for (const die of rollCustomFormula('3d6')!.rolls) {
        expect(die).toBeGreaterThanOrEqual(1);
        expect(die).toBeLessThanOrEqual(6);
      }
    }
  });

  it('can roll both the lowest and the highest face', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    expect(rollCustomFormula('1d6')?.total).toBe(1);

    vi.spyOn(Math, 'random').mockReturnValue(0.9999);
    expect(rollCustomFormula('1d6')?.total).toBe(6);
  });
});

describe('parseDamageFormula', () => {
  it.each([
    ['1d8 + 2 piercing', { diceCount: 1, diceSides: 8, modifier: 2 }],
    ['2d6-1', { diceCount: 2, diceSides: 6, modifier: -1 }],
    ['1d10', { diceCount: 1, diceSides: 10, modifier: 0 }],
    ['3d4 fire', { diceCount: 3, diceSides: 4, modifier: 0 }],
  ])('parses %j', (formula, expected) => {
    expect(parseDamageFormula(formula)).toEqual(expected);
  });

  it('falls back to 1d20 and warns when it cannot parse', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    expect(parseDamageFormula('nonsense')).toEqual({ diceCount: 1, diceSides: 20, modifier: 0 });
    expect(warn).toHaveBeenCalledOnce();
  });
});

describe('calculateAbilityModifier', () => {
  it.each([
    [10, 0],
    [11, 0],
    [8, -1],
    [20, 5],
    [1, -5],
  ])('score %i gives %i', (score, modifier) => {
    expect(calculateAbilityModifier(score)).toBe(modifier);
  });
});

describe('calculateProficiencyBonus', () => {
  it.each([
    [1, 2],
    [4, 2],
    [5, 3],
    [9, 4],
    [13, 5],
    [17, 6],
    [20, 6],
  ])('level %i gives +%i', (level, bonus) => {
    expect(calculateProficiencyBonus(level)).toBe(bonus);
  });
});

describe('d20 roll formulas', () => {
  it.each([rollAbilityCheck, rollSavingThrow, rollSkillCheck, rollAttack])(
    '%# shows one sign before the bonus',
    (roll) => {
      expect(roll('Test', 3).formula).toBe('d20+3');
      expect(roll('Test', 0).formula).toBe('d20+0');
      expect(roll('Test', -2).formula).toBe('d20-2');
    },
  );
});
