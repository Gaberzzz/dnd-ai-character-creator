import type { CharacterData } from '~/types/character';

/**
 * Whether the character is up, dying, stable or dead. Only the death saves are kept with the
 * character: the state is worked out from hit points first, so the two can't disagree. Everything
 * here is pure, like the changes in playChanges.
 */

export type LifeState = 'up' | 'dying' | 'stable' | 'dead';

/** Hit points that can't be read as a number say nothing, so the character counts as up. */
export function lifeState(c: CharacterData): LifeState {
  if (!(parseInt(c.currentHitPoints) <= 0)) return 'up';
  const { successes, failures, outright } = c.deathSaves ?? NO_MARKS;
  if (outright || failures >= 3) return 'dead';
  return successes >= 3 ? 'stable' : 'dying';
}

type DeathSaves = NonNullable<CharacterData['deathSaves']>;

const NO_MARKS: DeathSaves = { successes: 0, failures: 0 };

/** Replaces the marks. No marks at all are left out, as on a character that never had any. */
export function withDeathSaves(c: CharacterData, marks: DeathSaves): CharacterData {
  const next: CharacterData = { ...c, deathSaves: marks };
  if (!marks.successes && !marks.failures && !marks.outright) delete next.deathSaves;
  return next;
}

/**
 * Above 0 hit points there are no death saves: old ones would come back at the next 0. At 0 there
 * is no concentration.
 */
export function settleLifeState(c: CharacterData): CharacterData {
  const up = lifeState(c) === 'up';
  if (up) return c.deathSaves ? withDeathSaves(c, NO_MARKS) : c;
  if (!c.concentratingOn) return c;
  const next = { ...c };
  delete next.concentratingOn;
  return next;
}

const clampMark = (n: number) => Math.max(0, Math.min(3, n));

/** Sets the marks of a dying character. The third success clears the failures. */
export function setDeathSaves(
  c: CharacterData,
  successes: number,
  failures: number,
): CharacterData {
  if (lifeState(c) !== 'dying') return c;
  const marks = { successes: clampMark(successes), failures: clampMark(failures) };
  if (marks.successes === 3 && marks.failures < 3) marks.failures = 0;
  return withDeathSaves(c, marks);
}

/** What a death save does: 10 or more succeeds, 1 fails twice, and 20 brings them back. */
export function applyDeathSave(c: CharacterData, die: number): CharacterData {
  if (lifeState(c) !== 'dying') return c;
  if (die === 20) return settleLifeState({ ...c, currentHitPoints: '1' });
  const { successes, failures } = c.deathSaves ?? NO_MARKS;
  return die >= 10
    ? setDeathSaves(c, successes + 1, failures)
    : setDeathSaves(c, successes, failures + (die === 1 ? 2 : 1));
}

/** The same in words, for the character before the roll. */
export function deathSaveOutcome(c: CharacterData, die: number): string {
  if (die === 20) return 'Back up with 1 HP';
  const after = applyDeathSave(c, die);
  const state = lifeState(after);
  if (state === 'stable') return 'Third success: stable';
  if (state === 'dead') return 'Third failure: dead';
  const { successes, failures } = after.deathSaves ?? NO_MARKS;
  if (die >= 10) return `Success: ${successes} of 3`;
  return `${die === 1 ? 'Two failures' : 'Failure'}: ${failures} of 3`;
}

/** Makes a dying character stable, or a stable one dying again. */
export function setStable(c: CharacterData, stable: boolean): CharacterData {
  if (lifeState(c) !== (stable ? 'dying' : 'stable')) return c;
  return withDeathSaves(c, stable ? { successes: 3, failures: 0 } : NO_MARKS);
}

/** For a DM who rules that the character isn't dead. */
export function reviveToDying(c: CharacterData): CharacterData {
  if (lifeState(c) !== 'dead') return c;
  const { successes, failures } = c.deathSaves ?? NO_MARKS;
  return withDeathSaves(c, { successes, failures: Math.min(2, failures) });
}

/** What a change did to the state, for screen readers. Empty when it did nothing. */
export function lifeNotice(before: CharacterData, after: CharacterData): string {
  const [was, is] = [lifeState(before), lifeState(after)];
  const old = before.deathSaves ?? NO_MARKS;
  const now = after.deathSaves ?? NO_MARKS;
  if (is === 'up') return was === 'up' ? '' : `No longer ${was}`;
  if (is !== 'dying') return was === is ? '' : is === 'stable' ? 'Stable' : 'Dead';
  if (now.failures > 0 && (was !== is || now.failures !== old.failures)) {
    return `Dying: ${now.failures} of 3 failures`;
  }
  if (was === is && now.successes !== old.successes) {
    return `Dying: ${now.successes} of 3 successes`;
  }
  return was !== is || now.failures !== old.failures ? 'Dying' : '';
}
