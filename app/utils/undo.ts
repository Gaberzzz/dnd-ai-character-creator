import type { CharacterData } from '~/types/character';

/**
 * Takes back changes made in play, newest first. An entry holds only the fields its change
 * touched, so undoing it leaves edits and conditions made since alone.
 */

const COVERED = [
  'currentHitPoints',
  'temporaryHitPoints',
  'deathSaves',
  'spentHitDice',
  'usedSpellSlots',
  'usedSorceryPoints',
  'concentratingOn',
  'exhaustion',
] as const;
type Covered = (typeof COVERED)[number];

export interface UndoEntry {
  /** What is taken back, such as "50 damage" */
  label: string;
  fields: Covered[];
  /** A field that is missing here was missing on the character. */
  before: Partial<CharacterData>;
  after: Partial<CharacterData>;
  /** A change with the same key extends this entry instead of adding one. */
  joinKey?: string;
}

const MAX_ENTRIES = 10;

/** A value to compare by. Nothing, zero and an empty list of counts all mean "none". */
function comparable(value: unknown): string {
  if (value && typeof value === 'object') {
    const filled = Object.entries(value).filter(([, v]) => v);
    return filled.length > 0 ? JSON.stringify(filled.sort(([a], [b]) => a.localeCompare(b))) : '';
  }
  return value === undefined || value === null || String(value) === '0' ? '' : String(value);
}
const same = (a: unknown, b: unknown) => comparable(a) === comparable(b);

const pick = (c: CharacterData, fields: Covered[]): Partial<CharacterData> =>
  Object.fromEntries(fields.filter((f) => f in c).map((f) => [f, c[f]]));

/** Adds the step from one character to the next. Without a change, the list stays as it is. */
export function recordChange(
  list: UndoEntry[],
  label: string,
  before: CharacterData,
  after: CharacterData,
  joinKey?: string,
): UndoEntry[] {
  const newest = list[0];
  if (joinKey && newest?.joinKey === joinKey) {
    return recordChange(list.slice(1), label, undoChange(before, newest), after, joinKey);
  }
  if (!COVERED.some((f) => !same(before[f], after[f]))) return list;
  // Also fields that only look different, such as "" and "0", so that undoing is exact.
  const fields = COVERED.filter((f) => before[f] !== after[f] || f in before !== f in after);
  const entry = { label, fields, before: pick(before, fields), after: pick(after, fields) };
  return [{ ...entry, ...(joinKey && { joinKey }) }, ...list].slice(0, MAX_ENTRIES);
}

/** The next change gets an entry of its own, whatever its key. */
export function sealNewest(list: UndoEntry[]): UndoEntry[] {
  if (!list[0]?.joinKey) return list;
  const sealed = { ...list[0] };
  delete sealed.joinKey;
  return [sealed, ...list.slice(1)];
}

/** Puts back what the entry's change replaced. */
export function undoChange(c: CharacterData, entry: UndoEntry): CharacterData {
  const next = { ...c };
  for (const field of entry.fields) {
    // Exhaustion can also be set by hand, and then the player's choice stays.
    if (field === 'exhaustion' && !same(c.exhaustion, entry.after.exhaustion)) continue;
    delete next[field as 'deathSaves'];
    if (field in entry.before) Object.assign(next, { [field]: entry.before[field] });
  }
  return next;
}

/** Whether saved edits changed something that older entries would overwrite or no longer fit. */
export function editsBreakUndo(before: CharacterData, after: CharacterData): boolean {
  const classes = (c: CharacterData) =>
    JSON.stringify((c.classes ?? []).map((x) => [x.name, x.subclass, x.level]));
  return (
    before.currentHitPoints !== after.currentHitPoints ||
    before.temporaryHitPoints !== after.temporaryHitPoints ||
    before.hitPointMaximum !== after.hitPointMaximum ||
    classes(before) !== classes(after)
  );
}
