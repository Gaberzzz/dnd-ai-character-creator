import type { CharacterData } from '~/types/character';
import { endConcentration, requestSave, startConcentration } from '~/utils/concentration';
import { MAX_EXHAUSTION } from '~/utils/conditions';
import { lifeState, settleLifeState, withDeathSaves } from '~/utils/lifeState';
import {
  calculateSorceryPoints,
  calculateSpellSlots,
  slotsLeft,
  totalSlots,
} from '~/utils/characterUtils';
import { spellLevel, type CastHow, type Spell } from '~/utils/spellRolls';

/**
 * Changes made in play, as opposed to edits: each takes a character and returns the next one.
 * They are pure, so one change can be applied to both an edited character and its saved copy.
 */

const toInt = (value: string | undefined) => parseInt(value ?? '') || 0;
const clamp = (value: number, max: number) => Math.max(0, Math.min(max, value));

/**
 * While concentrating, a hit also asks for a save, or ends it at 0 hit points. The whole amount
 * counts for the save, whatever temporary hit points absorb.
 */
export function applyDamage(c: CharacterData, amount: number, crit = false): CharacterData {
  if (!(amount > 0)) return c;
  return settleLifeState(requestSave(takeDamage(c, amount, crit), amount));
}

/** Temporary hit points absorb damage first. Hit points stop at 0, where the rest can kill. */
function takeDamage(c: CharacterData, amount: number, crit: boolean): CharacterData {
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

/** Ends concentration and one level of exhaustion too. Other conditions and Inspiration stay. */
export function longRest(c: CharacterData): CharacterData {
  return settleLifeState({
    ...endConcentration(c.exhaustion ? setExhaustion(c, c.exhaustion - 1) : c),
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

/** key: "1"-"9" for regular spell levels, "warlock" for Pact Magic */
export function changeSpellSlot(c: CharacterData, key: string, delta: number): CharacterData {
  const used = clamp((c.usedSpellSlots?.[key] ?? 0) + delta, totalSlots(c, key));
  return { ...c, usedSpellSlots: { ...c.usedSpellSlots, [key]: used } };
}

/**
 * Spends the chosen slot, if any, and starts concentration for a spell that needs it, as one
 * change. Nothing happens when that slot isn't left or is too low.
 */
export function castSpell(c: CharacterData, spell: Spell, how: CastHow): CharacterData {
  let level = spellLevel(spell, how.kind === 'cantrip');
  let next = c;
  if (how.kind === 'slot') {
    const slot =
      how.key === 'warlock' ? calculateSpellSlots(c).warlockSlots?.level : Number(how.key);
    if (!level || !slot || slot < level || slotsLeft(c, how.key) <= 0) return c;
    level = slot;
    next = changeSpellSlot(c, how.key, 1);
  }
  if (how.kind === 'ritual' && !spell.ritual) return c;
  return spell.concentration ? startConcentration(next, spell.name, level || undefined) : next;
}

export function changeSorceryPoints(c: CharacterData, delta: number): CharacterData {
  const used = clamp((c.usedSorceryPoints ?? 0) + delta, calculateSorceryPoints(c));
  return { ...c, usedSorceryPoints: used };
}
