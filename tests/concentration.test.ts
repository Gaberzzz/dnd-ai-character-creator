import { describe, expect, it } from 'vitest';
import type { CharacterData } from '~/types/character';
import {
  concentrationBonus,
  concentrationDC,
  concentrationNotice,
  endConcentration,
  endingCondition,
  requestSave,
  resolveSave,
  startConcentration,
} from '~/utils/concentration';
import { CONDITIONS } from '~/utils/conditions';
import { sampleCharacter } from './fixtures/sampleCharacter';

const up: CharacterData = Object.freeze({ ...sampleCharacter, currentHitPoints: '20' });
const on = (saves?: number[]): CharacterData => ({
  ...up,
  concentratingOn: { spell: 'Bless', level: 2, ...(saves && { saves }) },
});

describe('concentrationDC', () => {
  it('is half the damage, at least 10 and at most 30', () => {
    for (let damage = 1; damage <= 100; damage++) {
      const expected = damage < 22 ? 10 : damage >= 60 ? 30 : Math.floor(damage / 2);
      expect(concentrationDC(damage), String(damage)).toBe(expected);
    }
    expect(concentrationDC(1000)).toBe(30);
  });
});

describe('concentration', () => {
  it('starts, and replaces any other with its saves', () => {
    expect(startConcentration(up, 'Bless', 1).concentratingOn).toEqual({
      spell: 'Bless',
      level: 1,
    });
    expect(startConcentration(on([5]), 'Hold Person', 3).concentratingOn).toEqual({
      spell: 'Hold Person',
      level: 3,
    });
    expect(startConcentration(up, 'Guidance').concentratingOn).toStrictEqual({ spell: 'Guidance' });
  });

  it('does not start at 0 HP', () => {
    const down = { ...up, currentHitPoints: '0' };
    expect(startConcentration(down, 'Bless', 1)).toBe(down);
  });

  it('ends with its saves', () => {
    expect(endConcentration(on([5, 30]))).toStrictEqual(up);
    expect(endConcentration(up)).toBe(up);
  });

  it('asks for a save for each hit, and answers the oldest first', () => {
    const two = requestSave(requestSave(on(), 5), 30);
    expect(two.concentratingOn?.saves).toEqual([5, 30]);
    const one = resolveSave(two, true);
    expect(one.concentratingOn?.saves).toEqual([30]);
    expect(resolveSave(one, true)).toStrictEqual(on());
    expect(resolveSave(two, false)).toStrictEqual(up);
    expect(requestSave(up, 5)).toBe(up);
    expect(requestSave(two, 0)).toBe(two);
    for (const none of [up, on()]) expect(resolveSave(none, false)).toBe(none);
  });

  it.each(CONDITIONS.map(({ key, name }) => [name, key]))('%s', (name, key) => {
    const ends = ['Incapacitated', 'Paralyzed', 'Petrified', 'Stunned', 'Unconscious'];
    const c = { ...up, conditions: [key] };
    expect(endingCondition(c)).toBe(ends.includes(name) ? name : null);
  });

  it('names the first condition that ends it', () => {
    const conditions = ['prone', 'stunned', 'paralyzed'];
    expect(endingCondition({ ...up, conditions })).toBe('Stunned');
    expect(endingCondition(up)).toBeNull();
  });

  it.each([
    [up, on(), 'Concentrating on Bless'],
    [on(), up, 'Concentration on Bless ended'],
    [on([5]), startConcentration(on(), 'Fly', 3), 'Concentrating on Fly'],
    [on(), on([30]), 'Concentration save, DC 15'],
    [on([30]), on([30, 50]), 'Concentration save, DC 25'],
    [on([30, 50]), on([50]), ''],
    [on(), on(), ''],
    [up, up, ''],
  ])('describes the change %#', (before, after, text) => {
    expect(concentrationNotice(before, after)).toBe(text);
  });

  it.each([
    ['+5', 5],
    ['-1', -1],
    ['−1', -1],
    ['5', 5],
    ['', null],
    ['good', null],
    [undefined, null],
  ])('reads the save bonus %j', (value, expected) => {
    const constitution = { proficient: false, value: value as string };
    expect(concentrationBonus({ ...up, savingThrows: { constitution } })).toBe(expected);
  });

  it('has no bonus without a Constitution save', () => {
    expect(concentrationBonus({ ...up, savingThrows: {} })).toBeNull();
  });
});
