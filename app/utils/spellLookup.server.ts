// Fills in spell details from the D&D 5e SRD API, so the model only has to name spells.
// Decisions: specs/003-faster-character-generation/research.md (R2)
import type { CharacterData } from '~/types/character';
import { calculateTotalLevel } from '~/utils/characterUtils';

// The versioned path: the bare /api/spells path answers with a redirect to it.
const SPELLS_URL = 'https://www.dnd5eapi.co/api/2014/spells';
const TIMEOUT_MS = 4000;

type Spell = CharacterData['spells'][number];

/** The fields of a dnd5e-api spell that the sheet uses. */
export interface SrdSpell {
  index: string;
  name: string;
  level: number;
  desc?: string[];
  higher_level?: string[];
  range?: string;
  components?: string[];
  material?: string;
  ritual?: boolean;
  duration?: string;
  concentration?: boolean;
  casting_time?: string;
  school?: { name: string };
  damage?: Array<{
    damage_type?: { name: string };
    damage_at_slot_level?: Record<string, string>;
    damage_at_character_level?: Record<string, string>;
  }>;
  dc?: { dc_type?: { name: string } };
}

interface SpellListItem {
  index: string;
  name: string;
}

const cache = new Map<string, Promise<SrdSpell | null>>();
let spellList: Promise<SpellListItem[]> | null = null;

/** Empties the caches. For tests. */
export function __resetSpellCache(): void {
  cache.clear();
  spellList = null;
}

/** "Tasha's Hideous Laughter" → "tashas-hideous-laughter", the API's index for a spell. */
export function spellIndex(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** Letters and digits only, for matching names that differ in spacing or punctuation. */
const looseName = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, '');

async function getJson<T>(url: string): Promise<T | null> {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!response.ok) return null;
    return (await response.json()) as T;
  } catch {
    return null; // Unreachable or too slow: the spell is kept by name.
  }
}

function loadSpellList(): Promise<SpellListItem[]> {
  if (!spellList) {
    spellList = getJson<{ results?: SpellListItem[] }>(SPELLS_URL).then((d) => d?.results ?? []);
    // Don't keep a failed list load: a later request may succeed.
    spellList.then((list) => {
      if (list.length === 0) spellList = null;
    });
  }
  return spellList;
}

async function fetchSpell(name: string): Promise<SrdSpell | null> {
  const index = spellIndex(name);
  if (!index) return null;
  const direct = await getJson<SrdSpell>(`${SPELLS_URL}/${index}`);
  if (direct) return direct;

  // Not under the obvious index: look for the same name with different spacing or punctuation.
  const wanted = looseName(name);
  const match = (await loadSpellList()).find((s) => looseName(s.name) === wanted);
  if (!match || match.index === index) return null;
  return getJson<SrdSpell>(`${SPELLS_URL}/${match.index}`);
}

/** The SRD entry for a spell name, or null when it is unknown or the API can't be reached. */
export function lookupSpell(name: string): Promise<SrdSpell | null> {
  const key = spellIndex(name);
  let pending = cache.get(key);
  if (!pending) {
    pending = fetchSpell(name);
    cache.set(key, pending);
    // Only remember answers: a failed lookup may work next time.
    pending.then((spell) => {
      if (!spell) cache.delete(key);
    });
  }
  return pending;
}

/** The damage string for a spell at its own level, or for a cantrip at the character's level. */
function damageText(srd: SrdSpell, totalLevel: number): string | undefined {
  const damage = srd.damage?.[0];
  if (!damage) return undefined;
  let dice: string | undefined;
  if (damage.damage_at_character_level) {
    const levels = Object.keys(damage.damage_at_character_level)
      .map(Number)
      .filter((l) => l <= Math.max(1, totalLevel))
      .sort((a, b) => b - a);
    dice = levels.length ? damage.damage_at_character_level[String(levels[0])] : undefined;
  } else if (damage.damage_at_slot_level) {
    dice = damage.damage_at_slot_level[String(srd.level)];
  }
  if (!dice) return undefined;
  const type = damage.damage_type?.name?.toLowerCase();
  return type ? `${dice} ${type}` : dice;
}

/** Converts an SRD spell into the sheet's spell shape. */
export function toCharacterSpell(
  srd: SrdSpell,
  context: { totalLevel: number; spellSaveDC?: string },
): Spell {
  const components = (srd.components ?? []).join(', ');
  const spell: Spell = {
    name: srd.name,
    level: String(srd.level),
    school: srd.school?.name ?? '',
    castingTime: srd.casting_time ?? '',
    range: srd.range ?? '',
    duration: srd.duration ?? '',
    description: (srd.desc ?? []).join('\n\n'),
    concentration: !!srd.concentration,
    ritual: !!srd.ritual,
    components: srd.material ? `${components} (${srd.material})` : components,
  };
  const higher = (srd.higher_level ?? []).join('\n\n');
  if (higher) spell.higherLevels = higher;
  const damage = damageText(srd, context.totalLevel);
  if (damage) spell.damage = damage;
  const dcType = srd.dc?.dc_type?.name;
  if (dcType) spell.saveDC = context.spellSaveDC ? `${dcType} ${context.spellSaveDC}` : dcType;
  return spell;
}

/**
 * Replaces each cantrip and spell with its SRD details, looking them all up at once.
 * With `onlyNames`, only those spells are looked up. Unknown spells are left as they are.
 */
export async function enrichSpells<T extends CharacterData>(
  character: T,
  onlyNames?: Set<string>,
): Promise<T> {
  const wanted = (spell: Spell) =>
    !onlyNames || [...onlyNames].some((n) => n.toLowerCase() === spell.name.toLowerCase());
  const context = {
    totalLevel: calculateTotalLevel(character),
    spellSaveDC: character.spellSaveDC,
  };
  const enrich = (list: Spell[] = []) =>
    Promise.all(
      list.map(async (spell) => {
        if (!wanted(spell)) return spell;
        const srd = await lookupSpell(spell.name);
        return srd ? toCharacterSpell(srd, context) : spell;
      }),
    );
  const [cantrips, spells] = await Promise.all([
    enrich(character.cantrips),
    enrich(character.spells),
  ]);
  return { ...character, cantrips, spells };
}
