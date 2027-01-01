import { describe, expect, it } from 'vitest';
import { firstDieSides, parseDamage } from '~/utils/damageFormula';
import { READABLE, REFUSED } from './fixtures/damageFormulas';

describe('parseDamage', () => {
  it.each(READABLE.map((row) => row.text))('reads %j', (text) => {
    expect(parseDamage(text)).not.toBeNull();
  });

  it.each(REFUSED)('refuses %j', (text) => {
    expect(parseDamage(text)).toBeNull();
  });

  it('groups terms by damage type', () => {
    expect(parseDamage('1d8 + 4 slashing + 2d6 fire')).toEqual({
      groups: [
        {
          type: 'slashing',
          terms: [
            { sign: 1, count: 1, sides: 8 },
            { sign: 1, amount: 4 },
          ],
        },
        { type: 'fire', terms: [{ sign: 1, count: 2, sides: 6 }] },
      ],
      notes: [],
    });
  });

  it('adds terms after the last type to the last group', () => {
    const groups = parseDamage('1d8 slashing + 1d6 fire + 3')!.groups;
    expect(groups.map((g) => [g.type, g.terms.length])).toEqual([
      ['slashing', 1],
      ['fire', 2],
    ]);
  });

  it('joins neighbours of the same type', () => {
    expect(parseDamage('1d8 slashing + 3 slashing')!.groups).toHaveLength(1);
  });

  it('keeps bracketed text as notes', () => {
    expect(parseDamage('1d8 + 3 slashing (+2 while raging) (1d10 two-handed)')!.notes).toEqual([
      '+2 while raging',
      '1d10 two-handed',
    ]);
  });

  it.each([
    ['100d1000', true],
    ['101d6', false],
    ['1d1001', false],
    ['1d1', false],
    ['9999', true],
    ['10000', false],
  ])('limits: %s', (text, readable) => {
    expect(parseDamage(text) !== null).toBe(readable);
  });

  it('refuses very long text quickly', () => {
    for (const part of ['1d8 + ', '(', 'a', ' ', '1', 'slashing ']) {
      const start = performance.now();
      expect(parseDamage(part.repeat(Math.ceil(10_000 / part.length)) + '?')).toBeNull();
      expect(performance.now() - start).toBeLessThan(50);
    }
  });
});

describe('firstDieSides', () => {
  it.each([
    ['1d12 + 4 slashing', 12],
    ['2d6 + 4 slashing', 6],
    ['3 + 1d4', 4],
    ['1 piercing', null],
    ['special', null],
    ['', null],
  ])('%j gives %s', (text, sides) => {
    expect(firstDieSides(text)).toBe(sides);
  });
});
