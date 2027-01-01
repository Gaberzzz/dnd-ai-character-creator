import type { CharacterData } from '~/types/character';
import { migrateCharacterData } from '~/utils/characterMigration';
import { CONDITIONS, MAX_EXHAUSTION } from '~/utils/conditions';
import { settleLifeState } from '~/utils/lifeState';

/**
 * Keeps the last open character in the browser, so that a reload doesn't lose it. Nothing here
 * throws: a browser may block storage, fill up, or hold something damaged.
 */

const CHARACTER_KEY = 'dnd-creator:last-character';
const VIEW_KEY = 'dnd-creator:last-view';
const VERSION = 1;

export type View = 'sheet' | 'generator';
/** A function, because just touching `localStorage` throws when the browser blocks it. */
export type GetStorage = () => Pick<Storage, 'getItem' | 'setItem'>;

type ParseResult = { ok: true; character: CharacterData } | { ok: false; reason: string };

export type StoredCharacter =
  | { status: 'found'; character: CharacterData; view: View }
  | { status: 'empty' | 'unreadable' | 'unavailable' };

const isObject = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v);

/** The list's entries, each with a name, since the sheet looks spells up by name. */
const namedList = (v: unknown) =>
  Array.isArray(v)
    ? v.filter(isObject).map((x) => (typeof x.name === 'string' ? x : { ...x, name: '' }))
    : [];

const isCount = (v: unknown, min: number, max: number) =>
  Number.isInteger(v) && (v as number) >= min && (v as number) <= max;

const isDeathSaves = (v: unknown) =>
  isObject(v) &&
  isCount(v.successes, 0, 3) &&
  isCount(v.failures, 0, 3) &&
  (v.outright === true || (v.outright === undefined && !!(v.successes || v.failures)));

const isConcentration = (v: unknown) =>
  isObject(v) &&
  typeof v.spell === 'string' &&
  !!v.spell.trim() &&
  (v.level === undefined || isCount(v.level, 1, 9)) &&
  (v.saves === undefined ||
    (Array.isArray(v.saves) &&
      v.saves.length > 0 &&
      v.saves.every((damage) => isCount(damage, 1, Number.MAX_SAFE_INTEGER))));

/** Removes status that can't be right. What is good stays exactly as it was. */
function cleanStatus(c: Record<string, unknown>) {
  if (!isDeathSaves(c.deathSaves)) delete c.deathSaves;
  if (!isConcentration(c.concentratingOn)) delete c.concentratingOn;
  if (!isCount(c.exhaustion, 1, MAX_EXHAUSTION)) delete c.exhaustion;
  if (c.inspiration !== true) delete c.inspiration;
  const conditions = (Array.isArray(c.conditions) ? c.conditions : []).filter(
    (key, i, all) => CONDITIONS.some((x) => x.key === key) && all.indexOf(key) === i,
  );
  if (conditions.length > 0) c.conditions = conditions;
  else delete c.conditions;
}

/** Checks a character from storage or a file, and fills in the lists the sheet relies on. */
export function parseCharacter(input: unknown): ParseResult {
  if (!isObject(input)) return { ok: false, reason: 'Invalid character data' };
  if (typeof input.characterName !== 'string' || !input.characterName.trim()) {
    return { ok: false, reason: 'Invalid character data: missing characterName field' };
  }
  const filled: Record<string, unknown> = {
    ...input,
    equipment: typeof input.equipment === 'string' ? input.equipment : '',
    skills: isObject(input.skills) ? input.skills : {},
    savingThrows: isObject(input.savingThrows) ? input.savingThrows : {},
    attacks: namedList(input.attacks),
    cantrips: namedList(input.cantrips),
    spells: namedList(input.spells),
    features: namedList(input.features),
    ...('classes' in input && { classes: namedList(input.classes) }),
  };
  // Left as it is when it is good: a file must come back exactly as it was exported.
  if (typeof filled.playStyle !== 'string' || !filled.playStyle.trim()) delete filled.playStyle;
  cleanStatus(filled);
  return { ok: true, character: settleLifeState(migrateCharacterData(filled)) };
}

export function readLastCharacter(getStorage: GetStorage): StoredCharacter {
  let text: string | null;
  let view: string | null;
  try {
    text = getStorage().getItem(CHARACTER_KEY);
    view = getStorage().getItem(VIEW_KEY);
  } catch {
    return { status: 'unavailable' };
  }
  if (text === null) return { status: 'empty' };
  try {
    const record: unknown = JSON.parse(text);
    if (isObject(record) && record.version === VERSION) {
      const parsed = parseCharacter(record.character);
      if (parsed.ok) {
        const lastView = view === 'sheet' ? 'sheet' : 'generator';
        return { status: 'found', character: parsed.character, view: lastView };
      }
    }
  } catch {
    // Not JSON: unreadable.
  }
  return { status: 'unreadable' };
}

function write(getStorage: GetStorage, key: string, value: string): boolean {
  try {
    getStorage().setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function writeLastCharacter(getStorage: GetStorage, character: CharacterData): boolean {
  const record = { version: VERSION, savedAt: new Date().toISOString(), character };
  return write(getStorage, CHARACTER_KEY, JSON.stringify(record));
}

export function writeLastView(getStorage: GetStorage, view: View): boolean {
  return write(getStorage, VIEW_KEY, view);
}
