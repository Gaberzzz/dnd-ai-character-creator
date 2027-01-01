import { describe, expect, it } from 'vitest';
import { attackLabel, readAttackBonus } from '~/utils/attacks';
import { findWeapon } from '~/utils/weapons';

describe('readAttackBonus', () => {
  it.each([
    ['+7', 7],
    ['7', 7],
    ['+7 to hit', 7],
    ['7 to hit', 7],
    ['-1', -1],
    ['−1', -1],
    ['+0', 0],
    ['+5 vs AC', 5],
    ['+5 (advantage)', 5],
    ['STR +7', 7],
    ['+6 (CHA)', 6],
    ['+7, reach 10 ft.', 7],
    ['+7 to hit, reach 10 ft., +1 weapon', 7],
  ])('%j is a to-hit bonus', (text, bonus) => {
    expect(readAttackBonus(text)).toEqual({ kind: 'hit', bonus });
  });

  it.each([
    ['DC 13 DEX', 13, ['dexterity']],
    ['dc 13 dex', 13, ['dexterity']],
    ['DC13 Dexterity', 13, ['dexterity']],
    ['DEX 13', 13, ['dexterity']],
    ['13 Dexterity save', 13, ['dexterity']],
    ['CON save DC 14', 14, ['constitution']],
    ['DC 15 STR or DEX', 15, ['strength', 'dexterity']],
    ['DC 13', 13, []],
  ])('%j is a save', (text, dc, abilities) => {
    expect(readAttackBonus(text)).toEqual({ kind: 'save', dc, abilities });
  });

  it.each(['special', '', '  ', '+PB', '+7 + 1d4', '+7/+2', '1d20+7', 'DC 8 + PB + CON', 'auto'])(
    '%j is only text',
    (text) => {
      expect(readAttackBonus(text)).toEqual({ kind: 'text' });
    },
  );
});

describe('attackLabel', () => {
  it.each([
    ['+7', '+7 to hit', '+7 to hit'],
    ['7', '+7 to hit', '+7 to hit'],
    ['+7 to hit, reach 10 ft.', '+7 to hit, reach 10 ft.', '+7 to hit, reach 10 ft.'],
    ['DC 13 DEX', 'DEX save, DC 13', 'Dexterity save, DC 13'],
    ['DC 15 STR or DEX', 'STR or DEX save, DC 15', 'Strength or Dexterity save, DC 15'],
    ['DC 13', 'Save DC 13', 'Save DC 13'],
    ['special', 'special', 'special'],
    ['', '', ''],
  ])('%j', (text, shown, spoken) => {
    expect(attackLabel(text)).toEqual({ shown, spoken });
  });
});

describe('findWeapon', () => {
  const melee = { melee: true, ranged: false, finesse: false };
  const finesse = { melee: true, ranged: false, finesse: true };
  const ranged = { melee: false, ranged: true, finesse: false };

  it.each([
    ['Flame Tongue Longsword', melee],
    ['Long Sword', melee],
    ['Greataxes', melee],
    ['Javelin', melee],
    ['Light Hammer', melee],
    ['Daggers', finesse],
    ['Rapier +1', finesse],
    ['Shortsword (off-hand)', finesse],
    ['+1 Hand Crossbow', ranged],
    ['Longbow', ranged],
    ['Bow', ranged],
    ['Dart', { melee: false, ranged: true, finesse: true }],
    ['Sword', finesse], // could be a shortsword, so the player decides
  ])('%j', (name, weapon) => {
    expect(findWeapon(name)).toEqual(weapon);
  });

  it.each(['Moonbrand', 'Unarmed Strike', 'Slingblade Oath', ''])('%j is unknown', (name) => {
    expect(findWeapon(name)).toBeNull();
  });
});
