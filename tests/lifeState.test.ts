import { describe, expect, it } from 'vitest';
import type { CharacterData } from '~/types/character';
import {
  applyDeathSave,
  deathSaveOutcome,
  lifeNotice,
  lifeState,
  reviveToDying,
  setDeathSaves,
  setStable,
  settleLifeState,
} from '~/utils/lifeState';
import { sampleCharacter } from './fixtures/sampleCharacter';

type Marks = NonNullable<CharacterData['deathSaves']>;

const at = (hp: string, deathSaves?: Marks): CharacterData =>
  Object.freeze({
    ...sampleCharacter,
    currentHitPoints: hp,
    ...(deathSaves && { deathSaves: Object.freeze(deathSaves) }),
  });
const marks = (successes: number, failures: number): Marks => ({ successes, failures });
const outright = { ...marks(1, 1), outright: true as const };

describe('lifeState', () => {
  it.each([
    ['', undefined, 'up'],
    ['abc', marks(0, 3), 'up'],
    ['1', undefined, 'up'],
    ['12', marks(0, 3), 'up'],
    ['0', undefined, 'dying'],
    ['-5', undefined, 'dying'],
    ['0', marks(2, 2), 'dying'],
    ['0', marks(3, 0), 'stable'],
    ['0', marks(0, 3), 'dead'],
    ['0', marks(3, 3), 'dead'],
    ['0', outright, 'dead'],
  ])('reads HP %j with marks %j as %s', (hp, saves, expected) => {
    expect(lifeState(at(hp, saves))).toBe(expected);
  });

  it('copes with a character that has no current HP', () => {
    const c: Partial<CharacterData> = { ...sampleCharacter };
    delete c.currentHitPoints;
    expect(lifeState(c as CharacterData)).toBe('up');
  });
});

describe('settleLifeState', () => {
  it('removes marks above 0 HP', () => {
    expect(settleLifeState(at('3', marks(1, 2)))).toStrictEqual(at('3'));
  });

  it('returns the same character when there is nothing to remove', () => {
    for (const c of [at('3'), at('0'), at('0', marks(1, 2))]) expect(settleLifeState(c)).toBe(c);
  });
});

describe('settleLifeState and concentration', () => {
  const concentratingOn = { spell: 'Bless', level: 1, saves: [5] };

  it('ends it at 0 HP and keeps it above', () => {
    for (const c of [at('0'), at('0', marks(3, 0)), at('0', marks(0, 3))]) {
      expect(settleLifeState({ ...c, concentratingOn })).toStrictEqual(c);
    }
    const up = { ...at('3'), concentratingOn };
    expect(settleLifeState(up)).toBe(up);
  });
});

describe('applyDeathSave', () => {
  const dice = Array.from({ length: 20 }, (_, i) => i + 1);

  it.each(dice)('counts a %i from no marks', (die) => {
    const next = applyDeathSave(at('0'), die);
    if (die === 20) expect(next).toStrictEqual(at('1'));
    else if (die === 1) expect(next.deathSaves).toEqual(marks(0, 2));
    else expect(next.deathSaves).toEqual(die >= 10 ? marks(1, 0) : marks(0, 1));
  });

  it.each(dice)('counts a %i from two successes and two failures', (die) => {
    const next = applyDeathSave(at('0', marks(2, 2)), die);
    expect(lifeState(next)).toBe(die === 20 ? 'up' : die >= 10 ? 'stable' : 'dead');
    if (die === 20) expect(next).toStrictEqual(at('1'));
    else expect(next.deathSaves).toEqual(die >= 10 ? marks(3, 0) : marks(2, 3));
  });

  it('does nothing unless the character is dying', () => {
    for (const c of [at('5'), at('0', marks(3, 0)), at('0', marks(0, 3)), at('0', outright)]) {
      expect(applyDeathSave(c, 1)).toBe(c);
      expect(applyDeathSave(c, 20)).toBe(c);
    }
  });

  it.each([
    [marks(1, 0), 12, 'Success: 2 of 3'],
    [marks(2, 0), 12, 'Third success: stable'],
    [marks(0, 0), 9, 'Failure: 1 of 3'],
    [marks(0, 0), 1, 'Two failures: 2 of 3'],
    [marks(0, 2), 9, 'Third failure: dead'],
    [marks(0, 2), 1, 'Third failure: dead'],
    [marks(0, 2), 20, 'Back up with 1 HP'],
  ])('explains %j and a %i as "%s"', (saves, die, text) => {
    expect(deathSaveOutcome(at('0', saves), die)).toBe(text);
  });
});

describe('changes by hand', () => {
  it('sets and removes marks', () => {
    expect(setDeathSaves(at('0'), 1, 2)).toStrictEqual(at('0', marks(1, 2)));
    expect(setDeathSaves(at('0', marks(1, 0)), 0, 0)).toStrictEqual(at('0'));
    expect(setDeathSaves(at('0', marks(2, 2)), 3, 2).deathSaves).toEqual(marks(3, 0));
    expect(lifeState(setDeathSaves(at('0', marks(1, 2)), 1, 3))).toBe('dead');
    expect(setDeathSaves(at('0'), 1, 9).deathSaves).toEqual(marks(1, 3));
  });

  it('sets marks only while dying', () => {
    for (const c of [at('5'), at('0', marks(3, 0)), at('0', outright)]) {
      expect(setDeathSaves(c, 1, 1)).toBe(c);
    }
  });

  it('makes a character stable, and dying again', () => {
    const stable = setStable(at('0', marks(1, 2)), true);
    expect(stable.deathSaves).toEqual(marks(3, 0));
    expect(setStable(stable, false)).toStrictEqual(at('0'));
    const dead = at('0', marks(0, 3));
    expect(setStable(dead, true)).toBe(dead);
  });

  it('sets a dead character back to dying', () => {
    expect(reviveToDying(at('0', marks(1, 3))).deathSaves).toEqual(marks(1, 2));
    expect(reviveToDying(at('0', outright)).deathSaves).toEqual(marks(1, 1));
    expect(reviveToDying(at('0', { ...marks(0, 0), outright: true }))).toStrictEqual(at('0'));
    const dying = at('0');
    expect(reviveToDying(dying)).toBe(dying);
  });
});

describe('lifeNotice', () => {
  it.each([
    [at('5'), at('4'), ''],
    [at('5'), at('0'), 'Dying'],
    [at('5'), at('0', { ...marks(0, 0), outright: true }), 'Dead'],
    [at('0'), at('0', marks(0, 2)), 'Dying: 2 of 3 failures'],
    [at('0'), at('0', marks(1, 0)), 'Dying: 1 of 3 successes'],
    [at('0', marks(3, 0)), at('0', marks(0, 1)), 'Dying: 1 of 3 failures'],
    [at('0'), at('0', marks(3, 0)), 'Stable'],
    [at('0'), at('1'), 'No longer dying'],
    [at('0', marks(0, 3)), at('1'), 'No longer dead'],
  ])('describes the change %#', (before, after, text) => {
    expect(lifeNotice(before, after)).toBe(text);
  });
});
