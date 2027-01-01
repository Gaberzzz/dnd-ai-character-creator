import type { CharacterData } from '~/types/character';
import { MAX_EXHAUSTION } from '~/utils/conditions';
import { lifeState, settleLifeState, withDeathSaves } from '~/utils/lifeState';
import { calculateSorceryPoints, calculateSpellSlots } from '~/utils/characterUtils';

/**
 * Changes made in play, as opposed to edits: each takes a character and returns the next one.
 * They are pure, so one change can be applied to both an edited character and its saved copy.
 */

const toInt = (value: string | undefined) => parseInt(value ?? '') || 0;
const clamp = (value: number, max: number) => Math.max(0, Math.min(max, value));

/** Temporary hit points absorb damage first. Hit points stop at 0, where the rest can kill. */
export function applyDamage(c: CharacterData, amount: number, crit = false): CharacterData {
  if (!(amount > 0)) return c;
  const temp = toInt(c.temporaryHitPoints);
  const absorbed = Math.min(Math.max(temp, 0), amount);
  const left = toInt(c.currentHitPoints) - (amount - absorbed);
  const next = {
    ...c,
    temporaryHitPoints: String(temp - absorbed),
    currentHitPoints: String(Math.max(0, left)),
  };

  const before = lifeState(c);
  if (left > 0 || before === 'dead') return next;
  // From stable, or from above 0, earlier marks don't count.
  const marks = (before === 'dying' && c.deathSaves) || { successes: 0, failures: 0 };
  const max = toInt(c.hitPointMaximum);
  const readable = !Number.isNaN(parseInt(c.currentHitPoints));
  if (readable && max > 0 && -left >= max) {
    return withDeathSaves(next, { ...marks, outright: true });
  }
  if (before === 'up') return withDeathSaves(next, marks);
  return withDeathSaves(next, {
    ...marks,
    failures: Math.min(3, marks.failures + (crit ? 2 : 1)),
  });
}

/** Hit points stop at the maximum. Any healing ends dying, and brings back the dead. */
export function applyHealing(c: CharacterData, amount: number): CharacterData {
  if (!(amount > 0)) return c;
  const healed = Math.min(toInt(c.currentHitPoints) + amount, toInt(c.hitPointMaximum));
  return settleLifeState({ ...c, currentHitPoints: String(healed) });
}

export function setTempHp(c: CharacterData, value: number): CharacterData {
  return { ...c, temporaryHitPoints: String(Math.max(0, Math.trunc(value) || 0)) };
}

/** Ends one level of exhaustion too. Other conditions and Inspiration stay. */
export function longRest(c: CharacterData): CharacterData {
  return settleLifeState({
    ...(c.exhaustion ? setExhaustion(c, c.exhaustion - 1) : c),
    currentHitPoints: c.hitPointMaximum,
    temporaryHitPoints: '0',
    spentHitDice: {},
    usedSpellSlots: {},
    usedSorceryPoints: 0,
  });
}

export function toggleCondition(c: CharacterData, key: string): CharacterData {
  const on = c.conditions ?? [];
  const conditions = on.includes(key) ? on.filter((x) => x !== key) : [...on, key];
  const next = { ...c, conditions };
  if (conditions.length === 0) delete (next as CharacterData).conditions;
  return next;
}

export function setExhaustion(c: CharacterData, level: number): CharacterData {
  const next: CharacterData = { ...c, exhaustion: clamp(level, MAX_EXHAUSTION) };
  if (!next.exhaustion) delete next.exhaustion;
  return next;
}

export function toggleInspiration(c: CharacterData): CharacterData {
  const next: CharacterData = { ...c, inspiration: true };
  if (c.inspiration) delete next.inspiration;
  return next;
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
