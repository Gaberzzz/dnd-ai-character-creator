import { describe, expect, it, vi } from 'vitest';
import {
  calculateAbilityModifier,
  calculateProficiencyBonus,
  rollCustomFormula,
  rollAbilityCheck,
  rollSavingThrow,
  rollSkillCheck,
  rollAttack,
  rollDamage,
  rollDeathSave,
  rollHealing,
} from '~/utils/diceRoller';
import type { RollResult } from '~/utils/diceRoller';
import { alternateDamage, getHealingSpell } from '~/utils/spellAttackConfig';
import { READABLE, REFUSED } from './fixtures/damageFormulas';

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

/** Makes the next dice show these faces. Each needs the sides of its die. */
const fixDice = (dice: number[], sides: number[]) => {
  const random = vi.spyOn(Math, 'random').mockReturnValue(0);
  dice.forEach((face, i) => random.mockReturnValueOnce((face - 0.5) / sides[i]));
};

/** The sides of each die a text rolls, in order. */
const sidesOf = (text: string) =>
  [...text.replace(/\(.*\)/g, '').matchAll(/(\d*)d(\d+)/gi)].flatMap(([, count, sides]) =>
    Array<number>(Number(count || 1)).fill(Number(sides)),
  );

/** Adds up a breakdown's own numbers, as a player would. */
const addUp = (breakdown: string) =>
  [
    ...breakdown
      .split('=')[0]
      .replace(/\(.*/, '')
      .matchAll(/([+-]?)\s*(?:\[([^\]]+)\]|(\d+))/g),
  ].reduce((sum, [, sign, dice, flat]) => {
    const value = dice ? dice.split('+').reduce((a, die) => a + Number(die), 0) : Number(flat);
    return sum + (sign === '-' ? -value : value);
  }, 0);

describe('rollDamage and rollHealing', () => {
  it.each(REFUSED)('make no roll for %j', (text) => {
    expect(rollDamage('X', text)).toBeNull();
    expect(rollHealing('X', text)).toBeNull();
  });

  it.each(READABLE)('$text stays in range and adds up', ({ text, min, max }) => {
    for (let i = 0; i < 1000; i++) {
      const roll = rollDamage('X', text)!;
      expect(roll.total).toBeGreaterThanOrEqual(min);
      expect(roll.total).toBeLessThanOrEqual(max);
      expect(Math.max(0, addUp(roll.breakdown))).toBe(roll.total);
    }
  });

  it.each(READABLE.filter((row) => row.breakdown))(
    '$text explains itself',
    ({ text, dice, breakdown }) => {
      fixDice(dice!, sidesOf(text));
      const roll = rollDamage('X', text)!;
      expect(roll.breakdown).toBe(breakdown);
      expect(roll.rolls).toEqual(dice);
    },
  );

  it('changes only the first die when another size is asked for', () => {
    fixDice([12, 6], [12, 6]);
    const roll = rollDamage('X', '1d8 + 1d6', 12)!;
    expect(roll.rolls).toEqual([12, 6]);
    expect(roll.formula).toBe('1d12 + 1d6');
  });

  it('adds the healing modifier to the amounts in the text', () => {
    fixDice([5], [8]);
    const roll = rollHealing('X', '1d8 + 2', 3)!;
    expect(roll).toMatchObject({ total: 10, modifier: 5, breakdown: '[5] + 2 + 3 = 10' });
    expect(rollHealing('Heal', '70')!.total).toBe(70);
  });
});

describe('spells', () => {
  it('rolls as many dice for both choices of Toll the Dead', () => {
    expect(alternateDamage('Toll the Dead', '2d8 necrotic')).toBe('2d12 necrotic');
    expect(alternateDamage('Toll the Dead', undefined)).toBeUndefined();
    expect(alternateDamage('Fire Bolt', '2d10 fire')).toBeUndefined();
  });

  it('heals 2d8 with Prayer of Healing', () => {
    expect(getHealingSpell('Prayer of Healing')).toMatchObject({
      healingDice: '2d8',
      appliesAbilityModifier: true,
    });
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

const D20_ROLLS = [rollAbilityCheck, rollSavingThrow, rollSkillCheck, rollAttack];

describe('advantage and disadvantage', () => {
  describe.each(D20_ROLLS)('%o', (roll) => {
    it.each([
      ['normal', [15], 7, 22, '15 + 7 = 22'],
      ['advantage', [9, 15], 7, 22, '15 + 7 = 22 (advantage: 15 over 9)'],
      ['disadvantage', [9, 15], 7, 16, '9 + 7 = 16 (disadvantage: 9 over 15)'],
      ['disadvantage', [15, 9], -2, 7, '9  -2 = 7 (disadvantage: 9 over 15)'],
      ['advantage', [12, 12], 0, 12, '12 + 0 = 12 (advantage: 12 over 12)'],
    ] as const)('%s with %j', (mode, dice, modifier, total, breakdown) => {
      fixDice([...dice], [20, 20]);
      const formula = `d20${modifier < 0 ? '' : '+'}${modifier}`;
      expect(roll('X', modifier, mode)).toMatchObject({
        rolls: dice,
        modifier,
        total,
        breakdown,
        formula,
      });
    });
  });

  it.each([
    ['advantage', Math.max],
    ['disadvantage', Math.min],
  ] as const)('%s always counts the right die', (mode, pick) => {
    for (let i = 0; i < 1000; i++) {
      const { rolls, total, breakdown } = rollAttack('X', 5, mode);
      expect(rolls).toHaveLength(2);
      expect(total).toBe(pick(...rolls) + 5);
      expect(breakdown).toContain(`${total - 5} + 5 = ${total} (`);
    }
  });
});

describe('natural 20s and 1s', () => {
  it.each([
    ['normal', [20], 7, 20, '20 + 7 = 27 (natural 20)'],
    ['normal', [1], 7, 1, '1 + 7 = 8 (natural 1)'],
    ['advantage', [20, 6], 7, 20, '20 + 7 = 27 (natural 20; advantage: 20 over 6)'],
    ['disadvantage', [1, 6], 7, 1, '1 + 7 = 8 (natural 1; disadvantage: 1 over 6)'],
    ['disadvantage', [20, 6], 7, undefined, '6 + 7 = 13 (disadvantage: 6 over 20)'],
    ['advantage', [1, 6], 7, undefined, '6 + 7 = 13 (advantage: 6 over 1)'],
    ['normal', [15], 5, undefined, '15 + 5 = 20'],
  ] as const)('%s with %j and %i', (mode, dice, modifier, natural, breakdown) => {
    for (const roll of D20_ROLLS) {
      fixDice([...dice], [20, 20]);
      const result = roll('X', modifier, mode);
      expect(result.natural).toBe(natural);
      expect(result.breakdown).toBe(breakdown);
    }
  });

  it.each([
    ['d20+5', 20, 20, '[20] + 5 = 25 (natural 20)'],
    ['1d20', 1, 1, '[1] = 1 (natural 1)'],
    ['d20', 19, undefined, '[19] = 19'],
  ])('custom %s showing %i', (formula, die, natural, breakdown) => {
    fixDice([die], [20]);
    expect(rollCustomFormula(formula)).toMatchObject({ breakdown });
    fixDice([die], [20]);
    expect(rollCustomFormula(formula)!.natural).toBe(natural);
  });

  it('are never other dice', () => {
    for (const random of [0, 0.9999]) {
      vi.spyOn(Math, 'random').mockReturnValue(random);
      for (const formula of ['2d20', 'd12', 'd100']) {
        expect(rollCustomFormula(formula)!.natural).toBeUndefined();
      }
      expect(rollDamage('X', '1d20')!.natural).toBeUndefined();
      expect(rollHealing('X', '1d20')!.natural).toBeUndefined();
    }
  });
});

describe('crit damage', () => {
  it.each([
    ['1d8 + 4', 6, 20, 2],
    ['1d8 + 4 slashing + 2d6 fire', 10, 44, 6],
    ['1 + 3 bludgeoning', 4, 4, 0],
    ['1d8 + 3 slashing (+2 while raging)', 5, 19, 2],
    ['60d6', 120, 720, 120],
    ['2d6', 4, 24, 4],
    ['3d8', 6, 48, 6],
  ])('%s', (text, min, max, dice) => {
    for (let i = 0; i < 1000; i++) {
      const roll = rollDamage('Axe', text, undefined, true)!;
      expect(roll.rolls).toHaveLength(dice);
      expect(roll.total).toBeGreaterThanOrEqual(min);
      expect(roll.total).toBeLessThanOrEqual(max);
      expect(roll.total).toBe(roll.rolls.reduce((a, b) => a + b, 0) + roll.modifier);
    }
  });

  it('says what it is', () => {
    fixDice([5, 3], [8, 8]);
    expect(rollDamage('Axe', '1d8 + 4 slashing', undefined, true)).toMatchObject({
      type: 'damage',
      name: 'Axe (Crit damage)',
      formula: '1d8 + 4 slashing (crit)',
      breakdown: '[5 + 3] + 4 = 12',
    });
  });

  it('refuses what normal damage refuses', () => {
    for (const text of REFUSED) expect(rollDamage('Axe', text, undefined, true)).toBeNull();
  });
});

/** Recorded before feature 008. These rolls were right, so they must not change. */
describe('results that must stay the same', () => {
  const outcome = (roll: RollResult | null) => {
    if (!roll) return null;
    const { id, timestamp, ...rest } = roll;
    expect(id).toMatch(/^roll-/);
    expect(timestamp).toBeInstanceOf(Date);
    return rest;
  };

  it.each([
    ['1d8 + 4 slashing', undefined, [5], 4, 9, '[5] + 4 = 9', '1d8 + 4 slashing'],
    ['1d8', undefined, [5], 0, 5, '[5] = 5', '1d8'],
    ['2d6 - 1 fire', undefined, [4, 4], -1, 7, '[4 + 4] - 1 = 7', '2d6 - 1 fire'],
    ['1d8 necrotic', 12, [7], 0, 7, '[7] = 7', '1d12 necrotic'],
  ])('damage %j', (text, sides, rolls, modifier, total, breakdown, formula) => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    expect(outcome(rollDamage('Axe', text, sides))).toEqual({
      type: 'damage',
      name: 'Axe (Damage)',
      formula,
      rolls,
      modifier,
      total,
      breakdown,
    });
  });

  it.each([
    [0, 5, '[5] = 5'],
    [3, 8, '[5] + 3 = 8'],
    [-1, 4, '[5] - 1 = 4'],
  ])('healing with modifier %i', (modifier, total, breakdown) => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    expect(outcome(rollHealing('Cure Wounds', '1d8', modifier))).toEqual({
      type: 'healing',
      name: 'Cure Wounds (Healing)',
      formula: '1d8',
      rolls: [5],
      modifier,
      total,
      breakdown,
    });
  });

  it.each([
    [rollAttack, 'attack', 'X (To Hit)'],
    [rollSavingThrow, 'saving-throw', 'X'],
    [rollSkillCheck, 'skill-check', 'X'],
    [rollAbilityCheck, 'ability-check', 'X'],
  ])('d20 roll %#', (roll, type, name) => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const base = { type, name, rolls: [11] };
    expect(outcome(roll('X', 3))).toEqual({
      ...base,
      formula: 'd20+3',
      modifier: 3,
      total: 14,
      breakdown: '11 + 3 = 14',
    });
    expect(outcome(roll('X', 0))).toMatchObject({ total: 11, breakdown: '11 + 0 = 11' });
    expect(outcome(roll('X', -2))).toMatchObject({ total: 9, breakdown: '11  -2 = 9' });
  });

  it('custom rolls', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    expect(outcome(rollCustomFormula('2d6+3'))).toMatchObject({
      total: 11,
      breakdown: '[4 + 4] + 3 = 11',
    });
    expect(outcome(rollCustomFormula('d20'))).toMatchObject({ total: 11, breakdown: '[11] = 11' });
  });
});

describe('rollDeathSave', () => {
  it.each([
    ['normal', [15], '15 + 0 = 15'],
    ['normal', [20], '20 + 0 = 20 (natural 20)'],
    ['normal', [1], '1 + 0 = 1 (natural 1)'],
    ['advantage', [9, 15], '15 + 0 = 15 (advantage: 15 over 9)'],
    ['disadvantage', [9, 15], '9 + 0 = 9 (disadvantage: 9 over 15)'],
  ] as const)('rolls with %s and %j', (mode, dice, breakdown) => {
    fixDice([...dice], [20, 20]);
    const roll = rollDeathSave(mode);
    expect(roll).toMatchObject({
      type: 'saving-throw',
      name: 'Death Save',
      modifier: 0,
      breakdown,
      rolls: dice,
    });
  });
});
