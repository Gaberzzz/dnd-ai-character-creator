import { describe, expect, it } from 'vitest';
import type { CharacterData } from '~/types/character';
import { getBonusDamageFeatures } from '~/utils/bonusDamageFeatures';
import { sampleCharacter, withoutClasses } from './fixtures/sampleCharacter';

const LONGSWORD = { name: 'Longsword', atkBonus: '+7', damage: '1d8 + 4 slashing' };
const weapon = (name: string, damage = '1d8', atkBonus = '+5') => ({ name, atkBonus, damage });

/** hero('Rogue 1', 'Fighter 4') */
const hero = (...classes: string[]): CharacterData => ({
  ...sampleCharacter,
  race: 'Human',
  features: [],
  classes: classes.map((text) => {
    const [, name, level] = text.match(/(.+) (\d+)/)!;
    return { name, subclass: '', level: Number(level) };
  }),
});
const withFeature = (character: CharacterData, name: string): CharacterData => ({
  ...character,
  features: [{ name, description: '' }],
});

const names = (character: CharacterData, attack = LONGSWORD) =>
  getBonusDamageFeatures(character, attack).map((f) => f.name);
const find = (character: CharacterData, name: string, attack = LONGSWORD) =>
  getBonusDamageFeatures(character, attack).find((f) => f.name === name);

describe('smite choices', () => {
  const options = (character: CharacterData, name = 'Divine Smite') =>
    find(character, name)?.options?.map((o) => [o.label, o.dice, o.slotKey, o.left]);

  it('come from the slots the character has', () => {
    expect(options(hero('Paladin 5'))).toEqual([
      ['1st level (2d8)', '2d8', '1', 4],
      ['2nd level (3d8)', '3d8', '2', 2],
    ]);
  });

  it('count used slots', () => {
    const used = { ...hero('Paladin 5'), usedSpellSlots: { '1': 1, '2': 2 } };
    expect(options(used)!.map((o) => o[3])).toEqual([3, 0]);
  });

  it('start at Paladin 2', () => {
    expect(options(hero('Paladin 1'))).toBeUndefined();
    expect(options(hero('Paladin 1', 'Sorcerer 9'))).toBeUndefined();
    expect(options(hero('Paladin 2'))).toHaveLength(1);
  });

  it('go past the Paladin’s own slots, but not past 5d8', () => {
    const all = options(hero('Paladin 5', 'Sorcerer 9'))!;
    expect(all.length).toBeGreaterThan(4);
    expect(all[all.length - 1][1]).toBe('5d8');
  });

  it('include pact slots for Divine Smite', () => {
    expect(options(hero('Paladin 2', 'Warlock 5'))).toEqual([
      ['1st level (2d8)', '2d8', '1', 2],
      ['Pact slot, 3rd level (4d8)', '4d8', 'warlock', 2],
    ]);
  });

  it('are pact slots only for Eldritch Smite', () => {
    const expected = [['Pact slot, 3rd level (4d8)', '4d8', 'warlock', 2]];
    const warlock = withFeature(hero('Warlock 5'), 'Eldritch Invocation: Eldritch Smite');
    expect(options(warlock, 'Eldritch Smite')).toEqual(expected);
    const mixed = withFeature(hero('Warlock 5', 'Wizard 3'), 'Eldritch Smite');
    expect(options(mixed, 'Eldritch Smite')).toEqual(expected);
  });
});

describe('class levels', () => {
  it.each([
    [['Rogue 1', 'Fighter 4'], '1d6'],
    [['Fighter 4', 'Rogue 1'], '1d6'],
    [['Fighter 1', 'Rogue 4'], '2d6'],
    [['Rogue 4', 'Fighter 1'], '2d6'],
    [['Rogue 5'], '3d6'],
  ])('Sneak Attack for %j is %s', (classes, dice) => {
    expect(find(hero(...classes), 'Sneak Attack', weapon('Rapier'))?.dice).toBe(dice);
    expect(find(hero(...classes), 'Sneak Attack', weapon('Shortbow'))?.dice).toBe(dice);
  });

  it('gives Improved Divine Smite at Paladin 11 only', () => {
    expect(names(hero('Paladin 2', 'Sorcerer 9'))).toEqual(['Divine Smite']);
    expect(names(hero('Sorcerer 9', 'Paladin 2'))).toEqual(['Divine Smite']);
    expect(names(hero('Paladin 11'))).toEqual(['Divine Smite', 'Improved Divine Smite']);
  });

  it('raises Planar Warrior at Ranger 11', () => {
    const planar = (...classes: string[]) =>
      find(withFeature(hero(...classes), 'Planar Warrior'), 'Planar Warrior')?.dice;
    expect(planar('Ranger 11')).toBe('2d8');
    expect(planar('Ranger 3', 'Fighter 8')).toBe('1d8');
  });

  it('reads a character saved with one class in the old form', () => {
    const old = { ...withoutClasses(), class: 'Rogue', level: '5' };
    expect(find(old, 'Sneak Attack', weapon('Rapier'))?.dice).toBe('3d6');
  });
});

describe('attacks a feature can apply to', () => {
  const SMITES = ['Divine Smite', 'Improved Divine Smite'];
  it.each([
    [LONGSWORD, SMITES, []],
    [weapon('Javelin'), SMITES, []],
    [weapon('Dagger'), SMITES, ['Sneak Attack']],
    [weapon('Longbow'), [], ['Sneak Attack']],
    [weapon('Moonbrand'), SMITES, ['Sneak Attack']],
    [weapon('Breath Weapon', '2d6 fire', 'DC 13 DEX'), [], []],
    [weapon('Fire Bolt', '2d10 fire'), [], []],
    [weapon('Fire Bolt (cantrip)', '2d10 fire'), [], []],
    [weapon('Booming Blade'), SMITES, ['Sneak Attack']],
  ])('$name', (attack, paladin, rogue) => {
    expect(names(hero('Paladin 11'), attack)).toEqual(paladin);
    expect(names(hero('Rogue 3'), attack)).toEqual(rogue);
  });

  it('offers features for any weapon on a bow', () => {
    const ranger = withFeature(hero('Ranger 3'), 'Colossus Slayer');
    expect(names(ranger, weapon('Longbow'))).toEqual(['Colossus Slayer']);
  });
});

describe('critical hits', () => {
  it.each([
    ['1d12 + 4 slashing', '1d12'],
    ['2d6 + 4 slashing', '1d6'],
    ['1 piercing', undefined],
    ['special', undefined],
  ])('use the die in %j', (damage, dice) => {
    const attack = weapon('Greataxe', damage);
    const halfOrc = { ...hero('Fighter 3'), race: 'Half-Orc' };
    const brutal = find(hero('Barbarian 9'), 'Brutal Critical', attack);
    expect(brutal?.name).toBe('Brutal Critical');
    expect(brutal?.dice).toBe(dice);
    expect(find(halfOrc, 'Savage Attacks', attack)?.dice).toBe(dice);
  });

  it('roll more dice at Barbarian 13 and 17, and none on a bow', () => {
    const dice = (level: number) =>
      find(hero(`Barbarian ${level}`), 'Brutal Critical', weapon('Greataxe', '1d12'))?.dice;
    expect([8, 9, 13, 17].map(dice)).toEqual([undefined, '1d12', '2d12', '3d12']);
    expect(names(hero('Barbarian 9'), weapon('Longbow'))).toEqual([]);
  });

  it('show doubled dice, and leave the doubling to the roll', () => {
    const crit = (character: CharacterData, name: string, attack = LONGSWORD) =>
      getBonusDamageFeatures(character, attack, true).find((f) => f.name === name)!;
    const sneak = crit(hero('Rogue 3'), 'Sneak Attack', weapon('Rapier'));
    expect(sneak).toMatchObject({ label: 'Sneak Attack (4d6)', dice: '2d6' });
    expect(crit(hero('Paladin 11'), 'Improved Divine Smite')).toMatchObject({
      label: 'Imp. Smite (2d8)',
      dice: '1d8',
    });
    const smite = crit(hero('Paladin 5'), 'Divine Smite').options!;
    expect(smite.map((o) => [o.label, o.dice])).toEqual([
      ['1st level (4d8)', '2d8'],
      ['2nd level (6d8)', '3d8'],
    ]);
  });

  it('never double what only applies to them', () => {
    const attack = weapon('Greataxe', '1d12');
    const orc = { ...hero('Barbarian 9'), race: 'Half-Orc' };
    const critOnly = (crit: boolean) =>
      getBonusDamageFeatures(orc, attack, crit).filter((f) => f.critOnly);
    expect(critOnly(true)).toHaveLength(2);
    expect(critOnly(true)).toEqual(critOnly(false));
  });
});
