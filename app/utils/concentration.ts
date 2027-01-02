import type { CharacterData } from '~/types/character';
import { CONDITIONS } from '~/utils/conditions';
import { lifeState } from '~/utils/lifeState';

/**
 * The one spell a character concentrates on, with the saves it still needs. Everything here is
 * pure. Dropping to 0 hit points ends it in `settleLifeState`.
 */

const MAX_DC = 30;
const ENDING = ['incapacitated', 'paralyzed', 'petrified', 'stunned', 'unconscious'];

/** Half the damage, at least 10 and at most 30. */
export const concentrationDC = (damage: number): number =>
  Math.min(MAX_DC, Math.max(10, Math.floor(damage / 2)));

export function endConcentration(c: CharacterData): CharacterData {
  if (!c.concentratingOn) return c;
  const next = { ...c };
  delete next.concentratingOn;
  return next;
}

/** Replaces any other spell. At 0 hit points the character can't concentrate. */
export function startConcentration(c: CharacterData, spell: string, level?: number): CharacterData {
  if (lifeState(c) !== 'up') return c;
  const name = spell.trim() || 'Unnamed spell';
  return { ...c, concentratingOn: { spell: name, ...(level && { level }) } };
}

function withSaves(c: CharacterData, saves: number[]): CharacterData {
  const concentratingOn = { ...c.concentratingOn!, saves };
  if (saves.length === 0) delete (concentratingOn as CharacterData['concentratingOn'])!.saves;
  return { ...c, concentratingOn };
}

/** Each hit needs a save of its own. */
export function requestSave(c: CharacterData, damage: number): CharacterData {
  if (!c.concentratingOn || !(damage > 0)) return c;
  return withSaves(c, [...(c.concentratingOn.saves ?? []), damage]);
}

/** Answers the oldest save. Failing one leaves nothing to save for. */
export function resolveSave(c: CharacterData, passed: boolean): CharacterData {
  const saves = c.concentratingOn?.saves;
  if (!saves?.length) return c;
  return passed ? withSaves(c, saves.slice(1)) : endConcentration(c);
}

/** The first condition that is on and ends concentration under the rules. It doesn't here. */
export function endingCondition(c: CharacterData): string | null {
  const key = c.conditions?.find((condition) => ENDING.includes(condition));
  return CONDITIONS.find((condition) => condition.key === key)?.name ?? null;
}

/** The Constitution save bonus, or null when there is no number to add. */
export function concentrationBonus(c: CharacterData): number | null {
  const text = String(c.savingThrows?.constitution?.value ?? '').replace(/[−–]/g, '-');
  const match = text.match(/[+-]?\d+/);
  return match ? Number(match[0]) : null;
}

/** What a change did to concentration, for screen readers. Empty when it did nothing. */
export function concentrationNotice(before: CharacterData, after: CharacterData): string {
  const [was, is] = [before.concentratingOn, after.concentratingOn];
  if (!is) return was ? `Concentration on ${was.spell} ended` : '';
  if (was?.spell !== is.spell) return `Concentrating on ${is.spell}`;
  const saves = is.saves ?? [];
  if (saves.length <= (was.saves?.length ?? 0)) return '';
  return `Concentration save, DC ${concentrationDC(saves[saves.length - 1])}`;
}
