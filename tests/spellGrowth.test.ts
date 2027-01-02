import { describe, expect, it } from 'vitest';
import { cantripDamage, grow, readGrowth } from '~/utils/spellGrowth';
import { moreSpells, recorded } from './fixtures/srdSpells';

const text = (name: string) => (recorded(name).higher_level ?? []).join('\n\n');
const grown = (formula: string, higher: string, level: number, slot: number) => {
  const growth = readGrowth(higher);
  return growth && grow(formula, growth, level, slot);
};
const above = (amount: string, level: string) =>
  `When you cast this spell using a higher slot, ${amount} for each slot level above ${level}.`;

describe('growth with the slot', () => {
  const unknown = [
    'Aid',
    'Chain Lightning',
    'False Life',
    'Flame Strike',
    'Magic Missile',
    'Scorching Ray',
    'Wall of Ice',
    'Wall of Thorns',
  ];

  const tables = [recorded('Fireball'), ...moreSpells].flatMap((spell) => {
    const table = spell.damage?.[0]?.damage_at_slot_level ?? spell.heal_at_slot_level;
    return table && spell.level > 0 && spell.higher_level?.length && !unknown.includes(spell.name)
      ? [{ name: spell.name, level: spell.level, table }]
      : [];
  });

  it('covers the spells that grow', () => expect(tables.length).toBeGreaterThanOrEqual(11));

  it.each(tables)("$name matches the SRD's own table", ({ name, level, table }) => {
    const plain = (formula: string) => formula.replace(' + MOD', '');
    for (let slot = level + 1; slot <= 9; slot++) {
      // Disintegrate's table has only its first row.
      const expected = table[slot];
      const result = grown(plain(table[level]), text(name), level, slot);
      if (expected) expect(result, `slot ${slot}`).toBe(plain(expected));
      else expect(result, `slot ${slot}`).not.toBeNull();
    }
  });

  it.each(unknown)('%s is not known', (name) => expect(readGrowth(text(name))).toBeNull());

  it.each([
    [undefined],
    [''],
    ['You can target one additional creature for each slot level above 1st.'],
    [above('the duration increases by 1 hour', '1st')],
    [above('the damage increases by 1d6, and the healing increases by 1d8', '1st')],
    [above('the spell creates one more dart', '1st')],
  ])('%j is not known', (higher) => expect(readGrowth(higher)).toBeNull());

  const d6 = above('the damage increases by 1d6', '3rd');
  const two = text('Spiritual Weapon').replace('1d8', '1d6');
  it.each([
    ['8d6 fire', d6, 3, 5, '10d6 fire'],
    ['3d6 fire', two, 2, 3, '3d6 fire'],
    ['3d6 fire', two, 2, 4, '4d6 fire'],
    ['3d6 fire', two, 2, 5, '4d6 fire'],
    ['3d6 fire', two, 2, 6, '5d6 fire'],
    ['2d10 radiant', text('Moonbeam'), 2, 3, '3d10 radiant'],
    ['10d6 + 40 force', text('Disintegrate'), 6, 7, '13d6 + 40 force'],
    ['2d8 bludgeoning + 4d6 cold', text('Ice Storm'), 4, 5, '3d8 bludgeoning + 4d6 cold'],
    ['70', text('Heal'), 6, 7, '80'],
    ['1d10 fire', d6, 3, 5, '1d10 + 2d6 fire'],
    ['2d6', above('the cold damage increases by 1d6', '1st'), 1, 2, '3d6'],
    // Growth that starts later than the spell's own level
    ['8d6 fire', above('the damage increases by 1d6', '4th'), 3, 5, '9d6 fire'],
    ['8d6 fire', above('the damage increases by 1d6', '4th'), 3, 4, '8d6 fire'],
  ])('%s with %j, %i to %i', (formula, higher, level, slot, expected) => {
    expect(grown(formula, higher, level, slot)).toBe(expected);
  });

  it.each([
    ['2d8 bludgeoning + 4d6 cold', d6],
    ['8d6 fire', above('the cold damage increases by 1d6', '3rd')],
    ['special', d6],
  ])('is unclear for %s', (formula, higher) => {
    expect(grown(formula, higher, 3, 4)).toBeNull();
  });
});

describe('cantrips', () => {
  const scaling = recorded('Fire Bolt').desc![1];
  const at = (damage: string, level: number, extra = {}) =>
    cantripDamage({ damage, description: scaling, ...extra }, level);

  it.each([
    [1, '1d10 fire'],
    [4, '1d10 fire'],
    [5, '2d10 fire'],
    [10, '2d10 fire'],
    [11, '3d10 fire'],
    [17, '4d10 fire'],
  ])('Fire Bolt at level %i', (level, expected) => {
    for (const saved of ['1d10 fire', '2d10 fire', '4d10 fire']) {
      expect(at(saved, level)).toEqual({ damage: expected, known: true });
    }
  });

  it('keeps damage typed by hand', () => {
    for (const damage of ['1d10+4 fire', '1d12 fire', '5d10 fire', 'special']) {
      expect(at(damage, 5)).toEqual({ damage, known: true });
    }
  });

  it('reads the scaling field too', () => {
    const extra = { description: 'You hurl fire.', higherLevels: scaling };
    expect(at('1d10 fire', 5, extra).damage).toBe('2d10 fire');
  });

  it('does not know how beams add up', () => {
    const description = recorded('Eldritch Blast').desc!.join(' ');
    const expected = { damage: '1d10 force', known: false };
    expect(at('1d10 force', 5, { description })).toEqual(expected);
  });

  it('copes with a cantrip that has no text', () => {
    expect(cantripDamage({ damage: undefined, description: '' }, 5)).toEqual({
      damage: undefined,
      known: false,
    });
  });
});
