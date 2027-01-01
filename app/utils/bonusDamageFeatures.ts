/**
 * Bonus Damage Features for D&D 5e
 * Finds the class, race and other features that can add damage dice to one attack.
 */

import type { CharacterData } from '~/types/character';
import { readAttackBonus } from '~/utils/attacks';
import {
  calculateSpellSlots,
  normalizeCharacterData,
  SPELL_LEVEL_LABELS,
} from '~/utils/characterUtils';
import { firstDieSides } from '~/utils/damageFormula';
import { slotsLeft } from '~/utils/playChanges';
import { OFFENSIVE_SPELLS } from '~/utils/spellAttackConfig';
import { findWeapon, type WeaponKind } from '~/utils/weapons';

type Attack = CharacterData['attacks'][number];

/** One way to pay for a smite. */
export interface SmiteOption {
  /** "2nd level (3d8)" */
  label: string;
  dice: string;
  /** "1" to "9", or "warlock" for a pact slot, as in `usedSpellSlots` */
  slotKey: string;
  left: number;
}

export interface BonusDamageFeature {
  name: string;
  label: string;
  condition?: string;
  critOnly?: boolean;
  /** For features with one roll. Missing when it needs the weapon's die and there is none. */
  dice?: string;
  /** For smites, which spend a spell slot */
  options?: SmiteOption[];
}

/** Spells that are an attack with a weapon, so weapon features do apply. */
const WEAPON_SPELLS = ['booming blade', 'green-flame blade'];

function isSpellAttack(name: string): boolean {
  const spell = name
    .replace(/\(.*?\)/g, '')
    .trim()
    .toLowerCase();
  return Object.hasOwn(OFFENSIVE_SPELLS, spell) && !WEAPON_SPELLS.includes(spell);
}

/** The dice a feature rolls: twice as many on a crit. */
type ShowDice = (dice: string) => string;
const doubleDice: ShowDice = (dice) => dice.replace(/^\d+/, (count) => String(Number(count) * 2));

function divineSmiteOptions(character: CharacterData, show: ShowDice): SmiteOption[] {
  const { slots } = calculateSpellSlots(character);
  const ordinary = slots.flatMap((total, i) => {
    if (total === 0) return [];
    const dice = `${Math.min(2 + i, 5)}d8`; // 2d8 at 1st level, 5d8 at most
    const slotKey = String(i + 1);
    return {
      label: `${SPELL_LEVEL_LABELS[i]} level (${show(dice)})`,
      dice,
      slotKey,
      left: slotsLeft(character, slotKey),
    };
  });
  return [...ordinary, ...pactSlotOptions(character, show, 5)];
}

/** 1d8, and 1d8 more for each level of the slot */
function pactSlotOptions(
  character: CharacterData,
  show: ShowDice,
  maxDice = Infinity,
): SmiteOption[] {
  const { warlockSlots } = calculateSpellSlots(character);
  if (!warlockSlots) return [];
  const dice = `${Math.min(1 + warlockSlots.level, maxDice)}d8`;
  return [
    {
      label: `Pact slot, ${SPELL_LEVEL_LABELS[warlockSlots.level - 1]} level (${show(dice)})`,
      dice,
      slotKey: 'warlock',
      left: slotsLeft(character, 'warlock'),
    },
  ];
}

function brutalCriticalDice(barbarianLevel: number): number {
  if (barbarianLevel >= 17) return 3;
  if (barbarianLevel >= 13) return 2;
  if (barbarianLevel >= 9) return 1;
  return 0;
}

/**
 * The features that can add damage to an attack, each at the level of the class that grants it.
 * A weapon the app doesn't know gets them all, and the player decides.
 * @param crit shows doubled dice in the labels. `dice` stays the normal amount: the roll doubles it.
 */
export function getBonusDamageFeatures(
  character: CharacterData,
  attack: Attack,
  crit = false,
): BonusDamageFeature[] {
  const show: ShowDice = crit ? doubleDice : (dice) => dice;
  if (readAttackBonus(attack.atkBonus).kind === 'save' || isSpellAttack(attack.name)) return [];

  const weapon = findWeapon(attack.name);
  const allows = (test: (weapon: WeaponKind) => boolean) => !weapon || test(weapon);
  const melee = allows((w) => w.melee);

  const classes = normalizeCharacterData(character).classes ?? [];
  const levelIn = (className: string) =>
    classes
      .filter((cls) => cls.name.toLowerCase().includes(className))
      .reduce((sum, cls) => sum + (Number(cls.level) || 0), 0);
  const has = (feature: string) =>
    (character.features ?? []).some((f) => f.name.toLowerCase().includes(feature.toLowerCase()));

  const result: BonusDamageFeature[] = [];

  const rogue = levelIn('rogue');
  if (rogue > 0 && allows((w) => w.finesse || w.ranged)) {
    const dice = `${Math.ceil(rogue / 2)}d6`;
    result.push({
      name: 'Sneak Attack',
      label: `Sneak Attack (${show(dice)})`,
      dice,
      condition: 'Once per turn with advantage or ally within 5ft of target',
    });
  }

  const paladin = levelIn('paladin');
  if (paladin >= 2 && melee) {
    result.push({
      name: 'Divine Smite',
      label: 'Divine Smite',
      condition: 'On melee hit, expend a spell slot (+1d8 vs undead/fiends)',
      options: divineSmiteOptions(character, show),
    });
  }
  if (paladin >= 11 && melee) {
    result.push({
      name: 'Improved Divine Smite',
      label: `Imp. Smite (${show('1d8')})`,
      dice: '1d8',
      condition: 'Automatic on every melee weapon hit',
    });
  }

  if (has('Colossus Slayer')) {
    result.push({
      name: 'Colossus Slayer',
      label: `Colossus Slayer (${show('1d8')})`,
      dice: '1d8',
      condition: 'Once per turn vs creature below max HP',
    });
  }
  if (has('Dread Ambusher')) {
    result.push({
      name: 'Dread Ambusher',
      label: `Dread Ambusher (${show('1d8')})`,
      dice: '1d8',
      condition: 'Extra damage on first attack of first turn in combat',
    });
  }
  if (has('Planar Warrior')) {
    const dice = levelIn('ranger') >= 11 ? '2d8' : '1d8';
    result.push({
      name: 'Planar Warrior',
      label: `Planar Warrior (${show(dice)})`,
      dice,
      condition: 'Bonus action to mark creature, once per turn',
    });
  }

  if (has('Eldritch Smite')) {
    const options = pactSlotOptions(character, show);
    if (options.length > 0) {
      result.push({
        name: 'Eldritch Smite',
        label: 'Eldritch Smite',
        condition:
          'On pact weapon hit, expend warlock spell slot. Knocks prone if Huge or smaller.',
        options,
      });
    }
  }

  // Critical hits roll the weapon's own die again.
  const sides = firstDieSides(attack.damage ?? '');
  const weaponDice = (count: number) => (sides ? { dice: `${count}d${sides}` } : {});

  const brutal = brutalCriticalDice(levelIn('barbarian'));
  if (brutal > 0 && melee) {
    result.push({
      name: 'Brutal Critical',
      label: `Brutal Crit (+${brutal} ${brutal === 1 ? 'die' : 'dice'})`,
      ...weaponDice(brutal),
      critOnly: true,
      condition: `On critical hit, roll ${brutal} extra weapon damage ${brutal === 1 ? 'die' : 'dice'}`,
    });
  }
  if ((character.race ?? '').toLowerCase().includes('half-orc') && melee) {
    result.push({
      name: 'Savage Attacks',
      label: 'Savage Attacks (+1 die)',
      ...weaponDice(1),
      critOnly: true,
      condition: 'On critical hit with melee weapon, roll 1 extra weapon damage die',
    });
  }

  return result;
}
