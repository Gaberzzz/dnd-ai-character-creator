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
const jackOfAllTradesBonus = (character: CharacterData, pb: number): number => {
  const bard = (normalizeCharacterData(character).classes ?? []).find(
    (cls) => cls.name.toLowerCase().trim() === 'bard',
  );
  return bard && bard.level >= 2 ? Math.floor(pb / 2) : 0;
};

/** "+5", "9" or "+5 (Alert)" as a number, or null. */
const initiativeNumber = (text: string | undefined): number | null => {
  const match = String(text ?? '')
    .replace(/[−–]/g, '-')
    .match(/^\s*([+-]?)\s*(\d{1,3})(?![\dd.])/i);
  return match ? Number(match[1] + match[2]) : null;
};

/**
 * What a character adds to initiative beyond Dexterity. Older versions of the app saved no bonus,
 * or changed the total without it, so a higher total counts as well.
 */
const initiativeBonusOf = (character: CharacterData): number => {
  const total = initiativeNumber(character.initiative);
  const implied = total === null ? null : total - abilityMod(character, 'dexterity');
  const saved = character.initiativeBonus;
  if (saved === undefined || saved === null || !Number.isFinite(Number(saved))) {
    return Math.max(0, implied ?? 0);
  }
  return Math.max(Number(saved), implied ?? Number(saved));
};

/** The Dexterity modifier plus the character's bonus. */
export const initiativeOf = (character: CharacterData): number =>
  abilityMod(character, 'dexterity') + initiativeBonusOf(character);

/** Writes the total and the bonus together, so that they agree. */
export const syncInitiative = <T extends CharacterData>(character: T): T => ({
  ...character,
  initiative: formatSigned(initiativeOf(character)),
  initiativeBonus: initiativeBonusOf(character),
});

/** Sets initiative to what the player typed. Without a number, the bonus is removed. */
export const setInitiative = <T extends CharacterData>(character: T, text: string): T => {
  const total = initiativeNumber(text);
  const initiativeBonus = total === null ? 0 : total - abilityMod(character, 'dexterity');
  return { ...character, initiative: text, initiativeBonus };
};

/** Changes Dexterity, and initiative with it. */
export const setDexterity = <T extends CharacterData>(character: T, dexterity: string): T => {
  const initiativeBonus = initiativeBonusOf(character);
  const changed = { ...character, dexterity, initiativeBonus };
  return {
    ...changed,
    initiative: formatSigned(abilityMod(changed, 'dexterity') + initiativeBonus),
  };
};

/** The ability a skill uses, e.g. stealth → dexterity. */
const skillAbility = (skill: string): Ability =>
  ABBREVIATION_TO_ABILITY[skillToAbility[skill] ?? ''] ?? 'strength';

/**
 * Recalculates every value the app can work out from scores, proficiencies and level:
 * ability modifiers, proficiency bonus, all 18 skills, all 6 saves, initiative, and the
 * spell save DC and attack bonus when a casting ability is set. Returns a new object.
 */
export function deriveStats<T extends CharacterData>(character: T): T {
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
 * Keeps bonuses already baked into a character's skill, save and initiative values (Expertise,
 * items), so a recalculation at a new level doesn't lose them. For each skill and save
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
  return {
    ...character,
    skills,
    savingThrows,
    initiativeBonus: initiativeBonusOf(character),
  };
}
