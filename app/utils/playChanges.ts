import type { CharacterData } from '~/types/character';
import { calculateSorceryPoints, calculateSpellSlots } from '~/utils/characterUtils';

/**
 * Changes made in play, as opposed to edits: each takes a character and returns the next one.
 * They are pure, so one change can be applied to both an edited character and its saved copy.
 */

const toInt = (value: string | undefined) => parseInt(value ?? '') || 0;
const clamp = (value: number, max: number) => Math.max(0, Math.min(max, value));

/** Temporary hit points absorb damage first. Hit points stop at 0. */
export function applyDamage(c: CharacterData, amount: number): CharacterData {
  if (!(amount > 0)) return c;
  const temp = toInt(c.temporaryHitPoints);
  const absorbed = Math.min(Math.max(temp, 0), amount);
  return {
    ...c,
    temporaryHitPoints: String(temp - absorbed),
    currentHitPoints: String(Math.max(0, toInt(c.currentHitPoints) - (amount - absorbed))),
  };
}

/** Hit points stop at the maximum. */
export function applyHealing(c: CharacterData, amount: number): CharacterData {
  if (!(amount > 0)) return c;
  const healed = Math.min(toInt(c.currentHitPoints) + amount, toInt(c.hitPointMaximum));
  return { ...c, currentHitPoints: String(healed) };
}

export function setTempHp(c: CharacterData, value: number): CharacterData {
  return { ...c, temporaryHitPoints: String(Math.max(0, Math.trunc(value) || 0)) };
}

export function longRest(c: CharacterData): CharacterData {
  return {
    ...c,
    currentHitPoints: c.hitPointMaximum,
    temporaryHitPoints: '0',
    spentHitDice: {},
    usedSpellSlots: {},
    usedSorceryPoints: 0,
  };
}

/** Counts one die as spent and heals by what it rolled. The caller checks that one is left. */
export function spendHitDie(c: CharacterData, dieSides: number, healed: number): CharacterData {
  const key = String(dieSides);
  return {
    ...applyHealing(c, healed),
    spentHitDice: { ...c.spentHitDice, [key]: (c.spentHitDice?.[key] ?? 0) + 1 },
  };
}

function totalSlots(c: CharacterData, key: string): number {
  const { slots, warlockSlots } = calculateSpellSlots(c);
  return key === 'warlock' ? (warlockSlots?.count ?? 0) : (slots[(parseInt(key) || 1) - 1] ?? 0);
}

/** Slots of one kind not used yet. Takes the same keys as `changeSpellSlot`. */
export const slotsLeft = (c: CharacterData, key: string): number =>
  Math.max(0, totalSlots(c, key) - (c.usedSpellSlots?.[key] ?? 0));

/** key: "1"-"9" for regular spell levels, "warlock" for Pact Magic */
export function changeSpellSlot(c: CharacterData, key: string, delta: number): CharacterData {
  const used = clamp((c.usedSpellSlots?.[key] ?? 0) + delta, totalSlots(c, key));
  return { ...c, usedSpellSlots: { ...c.usedSpellSlots, [key]: used } };
}

export function changeSorceryPoints(c: CharacterData, delta: number): CharacterData {
  const used = clamp((c.usedSorceryPoints ?? 0) + delta, calculateSorceryPoints(c));
  return { ...c, usedSorceryPoints: used };
}
