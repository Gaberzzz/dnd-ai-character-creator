import type { CharacterData } from '~/types/character';
import {
  calculateModifier,
  calculateProficiencyBonusFromLevel,
  calculateTotalLevel,
  normalizeCharacterData,
  skillToAbility,
} from '~/utils/characterUtils';

export const ABILITIES = [
  'strength',
  'dexterity',
  'constitution',
  'intelligence',
  'wisdom',
  'charisma',
] as const;
export type Ability = (typeof ABILITIES)[number];

const ABBREVIATION_TO_ABILITY: Record<string, Ability> = {
  STR: 'strength',
  DEX: 'dexterity',
  CON: 'constitution',
  INT: 'intelligence',
  WIS: 'wisdom',
  CHA: 'charisma',
};

/** A character with the draft-only extras the derive step reads. */
export type DerivableCharacter = CharacterData & { initiativeBonus?: number };

export const formatSigned = (n: number): string => (n >= 0 ? `+${n}` : `${n}`);

/** Parses "+3", "-1" or "3"; anything else counts as 0. */
const parseSigned = (value: string | undefined): number => {
  const n = parseInt(String(value ?? '').replace(/\s/g, ''), 10);
  return Number.isNaN(n) ? 0 : n;
};

const abilityMod = (character: CharacterData, ability: Ability): number =>
  calculateModifier(parseInt(character[ability]) || 10);

export const proficiencyBonusFor = (character: CharacterData): number =>
  calculateProficiencyBonusFromLevel(String(calculateTotalLevel(character)));

/** Jack of All Trades: a Bard of level 2+ adds half their proficiency bonus to skills they lack. */
export const jackOfAllTradesBonus = (character: CharacterData, pb: number): number => {
  const bard = (normalizeCharacterData(character).classes ?? []).find(
    (cls) => cls.name.toLowerCase().trim() === 'bard',
  );
  return bard && bard.level >= 2 ? Math.floor(pb / 2) : 0;
};

/** The ability a skill uses, e.g. stealth → dexterity. */
const skillAbility = (skill: string): Ability =>
  ABBREVIATION_TO_ABILITY[skillToAbility[skill] ?? ''] ?? 'strength';

/**
 * Recalculates every value the app can work out from scores, proficiencies and level:
 * ability modifiers, proficiency bonus, all 18 skills, all 6 saves, initiative, and the
 * spell save DC and attack bonus when a casting ability is set. Returns a new object.
 */
export function deriveStats<T extends DerivableCharacter>(character: T): T {
  const pb = proficiencyBonusFor(character);
  const jack = jackOfAllTradesBonus(character, pb);
  const mods = Object.fromEntries(ABILITIES.map((a) => [a, abilityMod(character, a)])) as Record<
    Ability,
    number
  >;

  const skills: CharacterData['skills'] = {};
  for (const skill of Object.keys(skillToAbility)) {
    const current = character.skills?.[skill];
    const proficient = !!current?.proficient;
    const bonus = current?.bonus;
    const total = mods[skillAbility(skill)] + (proficient ? pb : jack) + (bonus ?? 0);
    skills[skill] = {
      proficient,
      value: formatSigned(total),
      ...(bonus ? { bonus } : {}),
    };
  }

  const savingThrows: CharacterData['savingThrows'] = {};
  for (const ability of ABILITIES) {
    const current = character.savingThrows?.[ability];
    const proficient = !!current?.proficient;
    const bonus = current?.bonus;
    const total = mods[ability] + (proficient ? pb : 0) + (bonus ?? 0);
    savingThrows[ability] = {
      proficient,
      value: formatSigned(total),
      ...(bonus ? { bonus } : {}),
    };
  }

  const derived: T = {
    ...character,
    strengthMod: formatSigned(mods.strength),
    dexterityMod: formatSigned(mods.dexterity),
    constitutionMod: formatSigned(mods.constitution),
    intelligenceMod: formatSigned(mods.intelligence),
    wisdomMod: formatSigned(mods.wisdom),
    charismaMod: formatSigned(mods.charisma),
    proficiencyBonus: formatSigned(pb),
    initiative: formatSigned(mods.dexterity + (Number(character.initiativeBonus) || 0)),
    skills,
    savingThrows,
  };

  // Accepts "WIS", "wis" or "Wisdom": saved characters use all three.
  const castingAbility =
    ABBREVIATION_TO_ABILITY[(character.spellcastingAbility ?? '').trim().slice(0, 3).toUpperCase()];
  if (castingAbility) {
    derived.spellSaveDC = String(8 + pb + mods[castingAbility]);
    derived.spellAttackBonus = formatSigned(pb + mods[castingAbility]);
  }

  return derived;
}

/**
 * Earlier versions saved a Bard's Jack of All Trades as a skill's own `bonus` at a level-up. Now
 * that it is worked out, that would count it twice, so this removes it. The total tells the two
 * apart: an old one has the bonus but not Jack of All Trades, and a bonus for an item has both.
 */
export function dropSavedJackOfAllTrades(character: CharacterData): CharacterData {
  const jack = jackOfAllTradesBonus(character, proficiencyBonusFor(character));
  if (!jack) return character;
  const skills = Object.fromEntries(
    Object.entries(character.skills).map(([skill, entry]) => {
      const { bonus, ...rest } = entry ?? {};
      const mod = abilityMod(character, skillAbility(skill));
      // It can be lower than today's, because it stayed as it was when the proficiency bonus rose.
      const isSaved =
        !!bonus &&
        bonus > 0 &&
        bonus <= jack &&
        !entry.proficient &&
        parseSigned(entry.value) === mod + bonus;
      return [skill, isSaved ? { ...rest, value: formatSigned(mod + jack) } : entry];
    }),
  );
  return { ...character, skills };
}

/**
 * Keeps bonuses already baked into a character's skill and save values (Expertise, items),
 * so a recalculation at a new level doesn't lose them. For each entry
 * with no recorded bonus, the part of its value that ability and proficiency don't explain
 * is stored as `bonus` when it is positive.
 */
export function preserveImpliedBonuses<T extends CharacterData>(character: T): T {
  const pb = proficiencyBonusFor(character);
  // deriveStats adds Jack of All Trades itself, so it isn't kept as a bonus of its own.
  const jack = jackOfAllTradesBonus(character, pb);
  const implied = (
    entry: { proficient: boolean; value: string; bonus?: number } | undefined,
    ability: Ability,
    isSkill: boolean,
  ) => {
    if (!entry || entry.bonus !== undefined || !String(entry.value ?? '').trim()) return entry;
    const base = entry.proficient ? pb : isSkill ? jack : 0;
    const extra = parseSigned(entry.value) - (abilityMod(character, ability) + base);
    return extra > 0 ? { ...entry, bonus: extra } : entry;
  };

  const skills = Object.fromEntries(
    Object.entries(character.skills ?? {}).map(([k, v]) => [k, implied(v, skillAbility(k), true)!]),
  );
  const savingThrows = Object.fromEntries(
    Object.entries(character.savingThrows ?? {}).map(([k, v]) => [
      k,
      (ABILITIES as readonly string[]).includes(k) ? implied(v, k as Ability, false)! : v,
    ]),
  );
  return { ...character, skills, savingThrows };
}
