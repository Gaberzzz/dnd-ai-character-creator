/**
 * Dice Rolling Utility for D&D 5e Character Sheet
 * Handles all dice rolling operations with formula parsing and history tracking
 */

import { parseDamage, type DamageAmount } from '~/utils/damageFormula';

/** How a d20 is rolled. Two dice with advantage or disadvantage, of which one counts. */
export type RollMode = 'normal' | 'advantage' | 'disadvantage';

export interface RollResult {
  id: string; // unique identifier for the roll
  type: string; // 'ability-check', 'saving-throw', 'skill-check', 'attack', 'damage', 'healing'
  name: string; // 'Strength', 'Acrobatics', 'Longsword', etc.
  formula: string; // 'd20+3', '1d8+2', '2d6', etc.
  rolls: number[]; // individual die rolls [18, 3] for '1d20+3'
  modifier: number; // the modifier applied
  total: number; // final result
  breakdown: string; // human-readable: "18 + 3 = 21"
  timestamp: Date;
  /** Set when the d20 that counted shows 20 or 1. */
  natural?: 20 | 1;
}

export interface SharedRollResult {
  id: string;
  characterName: string;
  type: string;
  name: string;
  formula: string;
  rolls: number[];
  modifier: number;
  total: number;
  breakdown: string;
  timestamp: string; // ISO string for JSON serialization
  natural?: 20 | 1;
}

/**
 * Calculate ability modifier from ability score
 */
export function calculateAbilityModifier(abilityScore: number): number {
  return Math.floor((abilityScore - 10) / 2);
}

/**
 * Calculate proficiency bonus from character level
 */
export function calculateProficiencyBonus(level: number): number {
  if (level <= 4) return 2;
  if (level <= 8) return 3;
  if (level <= 12) return 4;
  if (level <= 16) return 5;
  return 6;
}

/**
 * Calculate spell save DC dynamically
 * Formula: 8 + ability modifier + proficiency bonus
 */
export function calculateSpellSaveDC(abilityScore: number, proficiencyBonus: number): number {
  const abilityMod = calculateAbilityModifier(abilityScore);
  return 8 + abilityMod + proficiencyBonus;
}

/**
 * Calculate spell attack bonus dynamically
 * Formula: ability modifier + proficiency bonus
 */
export function calculateSpellAttackBonus(abilityScore: number, proficiencyBonus: number): number {
  const abilityMod = calculateAbilityModifier(abilityScore);
  return abilityMod + proficiencyBonus;
}

/**
 * Format spell attack bonus for display (e.g., "+4" or "-2")
 */
export function formatSpellBonus(bonus: number): string {
  return bonus >= 0 ? `+${bonus}` : `${bonus}`;
}

/**
 * Roll a single die with a specified number of sides
 */
function rollDice(sides: number): number {
  return Math.floor(Math.random() * sides) + 1;
}

/**
 * Roll multiple dice and return individual results
 */
function rollMultipleDice(count: number, sides: number): number[] {
  return Array.from({ length: count }, () => rollDice(sides));
}

/** 20 or 1 when a d20 shows it. Says nothing about success, which is for the DM. */
function naturalOf(die: number): 20 | 1 | undefined {
  return die === 20 || die === 1 ? die : undefined;
}

/**
 * Rolls a d20 and adds the modifier. The breakdown says everything about the roll, because it is
 * all that other players and the Owlbear extension see: "15 + 7 = 22 (advantage: 15 over 9)".
 */
function rollD20(
  type: string,
  name: string,
  modifier: number,
  mode: RollMode = 'normal',
): RollResult {
  const rolls = rollMultipleDice(mode === 'normal' ? 1 : 2, 20);
  const [low, high] = [Math.min(...rolls), Math.max(...rolls)];
  const [counted, dropped] = mode === 'disadvantage' ? [low, high] : [high, low];
  const total = counted + modifier;
  const natural = naturalOf(counted);
  const notes = [
    ...(natural ? [`natural ${natural}`] : []),
    ...(mode === 'normal' ? [] : [`${mode}: ${counted} over ${dropped}`]),
  ];
  const note = notes.length > 0 ? ` (${notes.join('; ')})` : '';

  return {
    id: generateId(),
    type,
    name,
    formula: `d20${modifier >= 0 ? '+' : ''}${modifier}`,
    rolls,
    modifier,
    total,
    breakdown: `${counted} ${modifier >= 0 ? '+' : ''} ${modifier} = ${total}${note}`,
    timestamp: new Date(),
    ...(natural && { natural }),
  };
}

/** Roll for an ability check (d20 + modifier) */
export function rollAbilityCheck(
  abilityName: string,
  modifier: number,
  mode?: RollMode,
): RollResult {
  return rollD20('ability-check', abilityName, modifier, mode);
}

/** Roll for a saving throw (d20 + modifier) */
export function rollSavingThrow(throwName: string, modifier: number, mode?: RollMode): RollResult {
  return rollD20('saving-throw', throwName, modifier, mode);
}

/** A death save adds nothing to the d20. What the number means is in `applyDeathSave`. */
export function rollDeathSave(mode?: RollMode): RollResult {
  return rollD20('saving-throw', 'Death Save', 0, mode);
}

/** Roll for a skill check (d20 + modifier) */
export function rollSkillCheck(skillName: string, modifier: number, mode?: RollMode): RollResult {
  return rollD20('skill-check', skillName, modifier, mode);
}

/** Roll for attack (d20 + attack bonus) */
export function rollAttack(weaponName: string, attackBonus: number, mode?: RollMode): RollResult {
  return rollD20('attack', `${weaponName} (To Hit)`, attackBonus, mode);
}

/**
 * Rolls everything in an amount and explains the result, such as
 * "[5] + 4 slashing + [3 + 6] fire = 18".
 */
function rollAmount({ groups, notes }: DamageAmount) {
  const rolls: number[] = [];
  let modifier = 0;
  let sum = 0;
  let explained = '';
  let parts = 0;

  for (const { type, terms } of groups) {
    for (const term of terms) {
      let value: number;
      let shown: string;
      if ('sides' in term) {
        const dice = rollMultipleDice(term.count, term.sides);
        rolls.push(...dice);
        value = dice.reduce((total, die) => total + die, 0);
        shown = `[${dice.join(' + ')}]`;
      } else {
        value = term.amount;
        shown = String(value);
        modifier += term.sign * value;
        // "+ 0" explains nothing
        if (value === 0 && !(parts === 0 && term === terms[terms.length - 1])) continue;
      }
      sum += term.sign * value;
      if (parts === 0) explained = term.sign < 0 ? `-${shown}` : shown;
      else explained += ` ${term.sign < 0 ? '-' : '+'} ${shown}`;
      parts++;
    }
    if (type && groups.length > 1) explained += ` ${type}`;
  }

  const total = Math.max(0, sum);
  let breakdown = explained === String(total) ? explained : `${explained} = ${total}`;
  if (sum < 0) breakdown += " (can't go below 0)";
  if (notes.length > 0) breakdown += ` (not included: ${notes.join('; ')})`;
  return { rolls, modifier, total, breakdown };
}

/**
 * Roll for damage using a damage formula (e.g., "1d8+2 slashing + 1d6 fire").
 * Optionally override the sides of the first die (e.g., for Toll the Dead: d8 vs d12).
 * A crit rolls twice the dice, and adds flat amounts once.
 * Returns null, without rolling, when the formula can't be read.
 */
export function rollDamage(
  weaponName: string,
  damageFormula: string,
  overrideDiceSides?: number,
  crit = false,
): RollResult | null {
  // Update formula if dice sides were overridden
  const formula =
    overrideDiceSides !== undefined
      ? damageFormula.replace(/d\d+/i, `d${overrideDiceSides}`)
      : damageFormula;
  const amount = parseDamage(formula);
  if (!amount) return null;
  if (crit) {
    for (const term of amount.groups.flatMap((group) => group.terms)) {
      if ('sides' in term) term.count *= 2;
    }
  }
  const result = rollAmount(amount);

  return {
    id: generateId(),
    type: 'damage',
    name: `${weaponName} (${crit ? 'Crit damage' : 'Damage'})`,
    formula: crit ? `${formula} (crit)` : formula,
    ...result,
    timestamp: new Date(),
  };
}

/**
 * Roll for healing using a healing formula (e.g., "1d4", "2d8", "70").
 * Optionally adds an ability modifier based on the healing spell type.
 * Returns null, without rolling, when the formula can't be read.
 */
export function rollHealing(
  spellName: string,
  healingFormula: string,
  abilityModifier: number = 0,
): RollResult | null {
  const amount = parseDamage(healingFormula);
  if (!amount) return null;
  if (abilityModifier !== 0) {
    amount.groups[amount.groups.length - 1].terms.push({
      sign: abilityModifier < 0 ? -1 : 1,
      amount: Math.abs(abilityModifier),
    });
  }
  const result = rollAmount(amount);

  return {
    id: generateId(),
    type: 'healing',
    name: `${spellName} (Healing)`,
    formula: healingFormula,
    ...result,
    timestamp: new Date(),
  };
}

/**
 * Roll a custom dice formula like "2d6+3", "d20", "1d8-1"
 * Returns null if the formula is invalid.
 */
export function rollCustomFormula(formula: string): RollResult | null {
  const normalized = formula.replace(/\s/g, '').toLowerCase();
  // Match optional count + d + sides + optional modifier: e.g. 2d6+3, d20, 1d8-1
  const match = normalized.match(/^(\d*)d(\d+)([+-]\d+)?$/);
  if (!match) return null;

  const diceCount = match[1] === '' ? 1 : parseInt(match[1], 10);
  const diceSides = parseInt(match[2], 10);
  const modifier = match[3] ? parseInt(match[3], 10) : 0;

  if (diceCount < 1 || diceCount > 100 || diceSides < 2 || diceSides > 1000) return null;

  const rolls = Array.from({ length: diceCount }, () => Math.floor(Math.random() * diceSides) + 1);
  const rollTotal = rolls.reduce((sum, r) => sum + r, 0);
  const total = rollTotal + modifier;

  const rollsBreakdown = rolls.length === 1 ? `${rolls[0]}` : rolls.join(' + ');
  const modifierPart =
    modifier > 0 ? ` + ${modifier}` : modifier < 0 ? ` - ${Math.abs(modifier)}` : '';
  const natural = diceCount === 1 && diceSides === 20 ? naturalOf(rolls[0]) : undefined;
  const displayFormula = `${diceCount === 1 ? '' : diceCount}d${diceSides}${modifier >= 0 && match[3] ? '+' + modifier : modifier < 0 ? modifier : ''}`;

  return {
    id: generateId(),
    type: 'custom',
    name: formula.trim(),
    formula: displayFormula,
    rolls,
    modifier,
    total,
    breakdown: `[${rollsBreakdown}]${modifierPart} = ${total}${natural ? ` (natural ${natural})` : ''}`,
    timestamp: new Date(),
    ...(natural && { natural }),
  };
}

/**
 * Generate a unique ID for a roll result
 */
function generateId(): string {
  return `roll-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Format a roll result for display
 */
export function formatRollResult(roll: RollResult): string {
  return `${roll.name}: ${roll.breakdown}`;
}

/**
 * Format timestamp for display
 */
export function formatTimestamp(date: Date): string {
  const now = new Date();
  const diff = now.getTime() - date.getTime();

  // Less than a minute
  if (diff < 60000) {
    return 'just now';
  }

  // Less than an hour
  if (diff < 3600000) {
    const minutes = Math.floor(diff / 60000);
    return `${minutes}m ago`;
  }

  // Less than a day
  if (diff < 86400000) {
    const hours = Math.floor(diff / 3600000);
    return `${hours}h ago`;
  }

  // Format as time
  return date.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}
