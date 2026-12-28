import { describe, expect, it } from 'vitest';
import type { RulesEdition } from '~/types/character';
import { calculateSpellSlots } from '~/utils/characterUtils';
import { sampleCharacter } from './fixtures/sampleCharacter';

type Cls = [name: string, level: number, subclass?: string];

/** Slots as "4/2", or "" for none. */
function slots(classes: Cls[], rulesEdition?: RulesEdition): string {
  const { slots } = calculateSpellSlots({
    ...sampleCharacter,
    rulesEdition,
    classes: classes.map(([name, level, subclass = '']) => ({ name, level, subclass })),
  });
  return slots.filter((n) => n > 0).join('/');
}

// The published tables, by class level. Level 1 differs by edition for Paladin and Ranger.
const HALF = [
  ...['2', '2', '3', '3', '4/2', '4/2', '4/3', '4/3', '4/3/2', '4/3/2'],
  ...['4/3/3', '4/3/3', '4/3/3/1', '4/3/3/1', '4/3/3/2', '4/3/3/2'],
  ...['4/3/3/3/1', '4/3/3/3/1', '4/3/3/3/2', '4/3/3/3/2'],
];
const THIRD = [
  ...['', '', '2', '3', '3', '3', '4/2', '4/2', '4/2', '4/3', '4/3', '4/3'],
  ...['4/3/2', '4/3/2', '4/3/2', '4/3/3', '4/3/3', '4/3/3', '4/3/3/1', '4/3/3/1'],
];
const levels = (table: string[]) => table.map((expected, i) => [i + 1, expected] as const);

describe('spell slots of one class', () => {
  describe.each(['Paladin', 'Ranger'])('%s', (name) => {
    it.each(levels(HALF))('level %i', (level, expected) => {
      expect(slots([[name, level]], '2024')).toBe(expected);
      expect(slots([[name, level]], '2014')).toBe(level === 1 ? '' : expected);
      expect(slots([[name, level]])).toBe(expected);
    });
  });

  it.each(levels(HALF))('Artificer level %i', (level, expected) => {
    expect(slots([['Artificer', level]], '2014')).toBe(expected);
    expect(slots([['Artificer', level]], '2024')).toBe(expected);
  });

  describe.each([
    ['Fighter', 'Eldritch Knight'],
    ['Rogue', 'Arcane Trickster'],
  ])('%s (%s)', (name, subclass) => {
    it.each(levels(THIRD))('level %i', (level, expected) => {
      expect(slots([[name, level, subclass]], '2014')).toBe(expected);
      expect(slots([[name, level, subclass]], '2024')).toBe(expected);
    });
  });

  it.each(['Bard', 'Cleric', 'Druid', 'Sorcerer', 'Wizard'])('%s', (name) => {
    expect(slots([[name, 1]])).toBe('2');
    expect(slots([[name, 5]])).toBe('4/3/2');
    expect(slots([[name, 20]])).toBe('4/3/3/3/3/2/2/1/1');
  });

  it('gives a Fighter without a casting subclass none', () => {
    expect(slots([['Fighter', 7, 'Champion']])).toBe('');
  });
});

describe('spell slots of several classes', () => {
  it('halves Ranger levels, rounding up under 2024 and down under 2014', () => {
    const c: Cls[] = [
      ['Ranger', 3],
      ['Wizard', 1],
    ];
    expect(slots(c, '2024')).toBe('4/2');
    expect(slots(c, '2014')).toBe('3');
  });

  it('matches the rulebook example of a Ranger 4 / Sorcerer 3', () => {
    const c: Cls[] = [
      ['Ranger', 4],
      ['Sorcerer', 3],
    ];
    expect(slots(c, '2024')).toBe('4/3/2');
    expect(slots(c, '2014')).toBe('4/3/2');
  });

  it('rounds Eldritch Knight levels down beside another caster', () => {
    const c: Cls[] = [
      ['Fighter', 4, 'Eldritch Knight'],
      ['Wizard', 1],
    ];
    expect(slots(c)).toBe('3');
  });

  it("uses the class's own table when only one class casts", () => {
    expect(
      slots([
        ['Paladin', 5],
        ['Fighter', 2, 'Champion'],
      ]),
    ).toBe('4/2');
  });

  it('keeps Warlock slots separate', () => {
    const { slots, warlockSlots } = calculateSpellSlots({
      ...sampleCharacter,
      classes: [
        { name: 'Ranger', subclass: '', level: 5 },
        { name: 'Warlock', subclass: '', level: 2 },
      ],
    });
    expect(slots.slice(0, 3)).toEqual([4, 2, 0]);
    expect(warlockSlots).toEqual({ count: 2, level: 1 });
  });
});
