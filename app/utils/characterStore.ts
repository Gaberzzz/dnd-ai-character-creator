import type { CharacterData } from '~/types/character';
import { dropSavedJackOfAllTrades } from '~/utils/characterDerive';
import { migrateCharacterData } from '~/utils/characterMigration';
import { HIT_DIE_SIZES } from '~/utils/characterUtils';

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

/** Drops a class's hit die unless it is a real one. */
const withValidHitDie = (cls: Record<string, unknown>) => {
  if (!('hitDie' in cls) || HIT_DIE_SIZES.some((d) => d === cls.hitDie)) return cls;
  const rest = { ...cls };
  delete rest.hitDie;
  return rest;
};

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
    ...('classes' in input && { classes: namedList(input.classes).map(withValidHitDie) }),
  };
  // Left as it is when it is good: a file must come back exactly as it was exported.
  if (typeof filled.playStyle !== 'string' || !filled.playStyle.trim()) delete filled.playStyle;
  // Missing means 2024, so anything unknown is dropped.
  if (filled.rulesEdition !== '2024' && filled.rulesEdition !== '2014') delete filled.rulesEdition;
  return { ok: true, character: dropSavedJackOfAllTrades(migrateCharacterData(filled)) };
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
