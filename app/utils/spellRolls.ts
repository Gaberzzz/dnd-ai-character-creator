import type { CharacterData } from '~/types/character';
import {
  calculateModifier,
  calculateSpellSlots,
  calculateTotalLevel,
  getSpellcastingAbilityScore,
  hasSpellcastingAbility,
  slotsLeft,
  SPELL_LEVEL_LABELS,
} from '~/utils/characterUtils';
import { parseDamage } from '~/utils/damageFormula';
import { alternateDamage, getSpellAttackType, readHealing } from '~/utils/spellAttackConfig';
import { cantripDamage, grow, readGrowth } from '~/utils/spellGrowth';

/** What a spell offers in play: its rolls at a level, and the ways to cast it. */

export type Spell = CharacterData['spells'][number];

/** 0 for a cantrip, and null when the level can't be read. */
export function spellLevel(spell: Spell, isCantrip: boolean): number | null {
  if (isCantrip || /cantrip/i.test(spell.level ?? '')) return 0;
  const level = parseInt(spell.level);
  return level >= 0 && level <= 9 ? level : null;
}

export interface SpellRolls {
  /** The character's bonus, as written. */
  attack?: string;
  save?: { ability?: string; dc?: number };
  autoHit?: true;
  damage?: string;
  /** The same damage with the other die of Toll the Dead. */
  altDamage?: string;
  /** With the modifier included. */
  healing?: string;
  /** Why a number may not be complete. */
  notes: string[];
}

/**
 * Spells with two types of damage, of which the app used to save only the first. The saved text is
 * replaced only when it is exactly that.
 */
const BOTH_TYPES: Record<string, [saved: string, full: string]> = {
  'ice storm': ['2d8 bludgeoning', '2d8 bludgeoning + 4d6 cold'],
  'flame strike': ['4d6 fire', '4d6 fire + 4d6 radiant'],
  'meteor swarm': ['20d6 fire', '20d6 fire + 20d6 bludgeoning'],
};

const signed = (modifier: number) =>
  modifier === 0 ? '' : ` ${modifier < 0 ? '-' : '+'} ${Math.abs(modifier)}`;
const firstNumber = (text: string | undefined) => {
  const match = String(text ?? '').match(/\d+/);
  return match ? Number(match[0]) : undefined;
};

/**
 * @param level the slot's level, or the spell's own. Cantrips go by the character's level instead.
 */
export function spellRolls(c: CharacterData, spell: Spell, level: number | null): SpellRolls {
  const name = spell.name.toLowerCase().trim();
  const config = getSpellAttackType(spell.name);
  // The app saves "none" for every spell that isn't in its list, so it only means "not known".
  const saved = spell.attackType === 'none' ? undefined : spell.attackType;
  const type = saved || config.attackType;
  const notes = new Set<string>();
  const rolls: SpellRolls = { notes: [] };

  if (type === 'attack' || /make a (ranged|melee) spell attack/i.test(spell.description ?? '')) {
    rolls.attack = c.spellAttackBonus ?? '';
  }
  const ability =
    spell.saveDC?.match(/STR|DEX|CON|INT|WIS|CHA/i)?.[0].toUpperCase() ?? config.saveType;
  if (type === 'save' || ability) {
    const dc = firstNumber(c.spellSaveDC) ?? firstNumber(spell.saveDC);
    rolls.save = { ...(ability && { ability }), ...(dc !== undefined && { dc }) };
  }
  if (type === 'auto-hit') rolls.autoHit = true;

  const withModifier = (formula: string, type = '') => {
    if (!hasSpellcastingAbility(c)) {
      notes.add('No spellcasting ability is set, so no modifier is added.');
      return formula + type;
    }
    return formula + signed(calculateModifier(getSpellcastingAbilityScore(c))) + type;
  };

  const own = spellLevel(spell, false);
  const isCantrip = level === 0;
  /** The dice at the level they are rolled at, or a note that says why they aren't. */
  const atLevel = (formula: string) => {
    if (isCantrip || level === null || own === null || level <= own) return formula;
    const growth = readGrowth(spell.higherLevels);
    const grown = growth && grow(formula, growth, own, level);
    if (grown) return grown;
    const see = spell.higherLevels?.trim() ? ' See At Higher Levels.' : '';
    notes.add(`These dice are for ${SPELL_LEVEL_LABELS[own - 1] ?? 'its own'} level.${see}`);
    return formula;
  };

  const healing = readHealing(spell.name, spell.description);
  let damage = spell.damage?.trim();
  const both = BOTH_TYPES[name];
  if (both && damage?.toLowerCase() === both[0]) damage = both[1];
  const isHealing =
    /\b(heal\w*|hp|hit points?|temp\w*)\b/i.test(damage ?? '') ||
    // The model sometimes writes a healing amount here. Damage would have a type.
    (healing && !parseDamage(damage ?? '')?.groups.some((group) => group.type));
  if (damage && damage !== '0' && !isHealing) {
    const mod = damage.match(/^(.*?)\s*\+\s*MOD\b(.*)$/);
    if (mod) damage = withModifier(mod[1], mod[2]);
    // Damage that can't be read still gets a button where there is an attack or a save, and
    // rolling it explains the problem.
    if (parseDamage(damage) || type !== 'none') {
      const cantrip = isCantrip
        ? cantripDamage({ ...spell, damage }, calculateTotalLevel(c))
        : null;
      if (cantrip && !cantrip.known && calculateTotalLevel(c) >= 5) {
        notes.add('This may not include what the cantrip gains at your level.');
      }
      rolls.damage = cantrip?.damage ?? atLevel(damage);
      const other = alternateDamage(spell.name, rolls.damage);
      if (other) rolls.altDamage = other;
    }
  }
  if (healing) {
    const dice = atLevel(healing.healingDice);
    rolls.healing = healing.appliesAbilityModifier ? withModifier(dice) : dice;
  }

  rolls.notes = [...notes];
  return rolls;
}

/** How a spell is cast. The slot key is "1" to "9", or "warlock" for Pact Magic. */
export type CastHow = { kind: 'slot'; key: string } | { kind: 'ritual' | 'free' | 'cantrip' };

export interface CastOption {
  how: CastHow;
  label: string;
}

/** The ways to cast a spell, in the order shown, and the reason when no slot fits. */
export function castOptions(
  c: CharacterData,
  spell: Spell,
  isCantrip: boolean,
): { options: CastOption[]; reason?: string } {
  const own = spellLevel(spell, isCantrip);
  if (own === 0) return { options: [{ how: { kind: 'cantrip' }, label: 'Cast' }] };

  const { slots, warlockSlots } = calculateSpellSlots(c);
  const all = [
    ...slots.map((total, i) => ({ key: String(i + 1), level: i + 1, total, pact: '' })),
    ...(warlockSlots
      ? [
          {
            key: 'warlock',
            level: warlockSlots.level,
            total: warlockSlots.count,
            pact: 'Pact slot, ',
          },
        ]
      : []),
  ].filter(({ total }) => total > 0);
  const fitting = all
    .map((slot) => ({ ...slot, left: slotsLeft(c, slot.key) }))
    .filter(({ level, left }) => own !== null && level >= own && left > 0);

  const options: CastOption[] = [
    ...fitting.map(({ key, level, left, total, pact }) => ({
      how: { kind: 'slot' as const, key },
      label: `${pact}${SPELL_LEVEL_LABELS[level - 1]} level, ${left} of ${total} left`,
    })),
    ...(spell.ritual
      ? [{ how: { kind: 'ritual' as const }, label: 'As a ritual, 10 minutes longer' }]
      : []),
    { how: { kind: 'free' }, label: 'No slot' },
  ];
  if (fitting.length > 0) return { options };
  const reason =
    own === null
      ? "This spell's level isn't known, so no slot can be chosen"
      : all.length === 0
        ? 'This character has no spell slots'
        : `No slots of ${SPELL_LEVEL_LABELS[own - 1]} level or higher left`;
  return { options, reason };
}
