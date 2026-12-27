// Turns the model's compact replies into full characters.
// Shapes and rules: specs/004-faster-character-generation/data-model.md
import type { CharacterClass, CharacterData, Feature } from '~/types/character';
import { skillToAbility } from '~/utils/characterUtils';
import { readProficiencies } from '~/utils/proficiencies';
import { ABILITIES, proficiencyBonusFor, type DerivableCharacter } from '~/utils/characterDerive';

/** A spell the model picked: a name, and its level when it gives one. */
export interface SpellPick {
  name: string;
  level?: number;
}

type Spell = CharacterData['spells'][number];
type Attack = CharacterData['attacks'][number];
type Proficiency = CharacterData['skills'][string];

/** The model's reply, unchecked. */
type Reply = Record<string, unknown>;

const STRING_FIELDS = [
  'characterName',
  'playerName',
  'race',
  'raceDescription',
  'classDescription',
  'subclassDescription',
  'background',
  'alignment',
  'experiencePoints',
  ...ABILITIES,
  'armorClass',
  'speed',
  'hitPointMaximum',
  'hitDice',
  'personalityTraits',
  'ideals',
  'bonds',
  'flaws',
  'equipment',
  'spellcastingAbility',
  'spellSaveDC',
  'spellAttackBonus',
  'cp',
  'sp',
  'ep',
  'gp',
  'pp',
] as const;

const SKILL_KEYS = Object.keys(skillToAbility);

const str = (v: unknown): string => (v === undefined || v === null ? '' : String(v));
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const obj = (v: unknown): Reply =>
  v && typeof v === 'object' && !Array.isArray(v) ? (v as Reply) : {};
const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** A usable play style, or '' when the model sent none or something that isn't text. */
const toPlayStyle = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');

/** Trims a skill key and accepts it only if it is one of the 18. */
const skillKey = (v: unknown): string | null => {
  const k = str(v).trim();
  return SKILL_KEYS.find((s) => s.toLowerCase() === k.toLowerCase()) ?? null;
};

const abilityKey = (v: unknown): string | null => {
  const k = str(v).trim().toLowerCase();
  return ABILITIES.find((a) => a === k || a.slice(0, 3) === k) ?? null;
};

/** A spell as the sheet stores it, with no details yet. */
export const unknownSpell = (pick: SpellPick): Spell => ({
  name: pick.name,
  level: pick.level === undefined || pick.level === null ? '' : String(pick.level),
  school: '',
  castingTime: '',
  range: '',
  duration: '',
  description: '',
});

/** Reads a spell pick: a bare name, or an object with a name. Old full spells keep their details. */
const toSpell = (v: unknown): Spell | null => {
  if (typeof v === 'string') return v.trim() ? unknownSpell({ name: v.trim() }) : null;
  const o = obj(v);
  const name = str(o.name).trim();
  if (!name) return null;
  const level = o.level === undefined || o.level === '' ? undefined : Number(o.level);
  const base = unknownSpell({ name, level: Number.isNaN(level) ? undefined : level });
  // A model that ignored the schema may still have sent details; keep the text fields it gave.
  for (const key of ['school', 'castingTime', 'range', 'duration', 'description'] as const) {
    if (o[key]) base[key] = str(o[key]);
  }
  return base;
};

const toFeature = (v: unknown): Feature | null => {
  const o = obj(v);
  const name = str(o.name).trim();
  if (!name) return null;
  return { name, description: str(o.description), category: str(o.category) || 'custom' };
};

const toAttack = (v: unknown): Attack | null => {
  const o = obj(v);
  const name = str(o.name).trim();
  return name ? { name, atkBonus: str(o.atkBonus), damage: str(o.damage) } : null;
};

const toClasses = (v: unknown): CharacterClass[] =>
  arr(v)
    .map((c) => obj(c))
    .filter((c) => str(c.name).trim())
    .map((c) => ({
      name: str(c.name).trim(),
      subclass: str(c.subclass),
      level: Math.max(1, parseInt(str(c.level)) || 1),
    }));

/** Copies single-class fields from `classes`, so older parts of the app keep working. */
function syncSingleClassFields(character: CharacterData): CharacterData {
  const classes = character.classes ?? [];
  if (classes.length === 0) return character;
  if (classes.length === 1) {
    return {
      ...character,
      class: classes[0].name,
      subclass: classes[0].subclass,
      level: String(classes[0].level),
    };
  }
  return { ...character, class: '', subclass: '', level: '' };
}

const emptyProficiencies = (keys: readonly string[]): Record<string, Proficiency> =>
  Object.fromEntries(keys.map((k) => [k, { proficient: false, value: '' }]));

/**
 * Builds a full character from a new-character reply. Derived numbers are left for
 * deriveStats, and spell details for enrichSpells.
 */
export function completeDraft(draft: Reply): DerivableCharacter {
  const base = Object.fromEntries(STRING_FIELDS.map((k) => [k, str(draft[k])])) as Record<
    (typeof STRING_FIELDS)[number],
    string
  >;

  let classes = toClasses(draft.classes);
  if (classes.length === 0 && str(draft.class).trim()) {
    // A model that ignored the schema and used the old single-class fields.
    classes = [
      {
        name: str(draft.class).trim(),
        subclass: str(draft.subclass),
        level: parseInt(str(draft.level)) || 1,
      },
    ];
  }

  const skills = emptyProficiencies(SKILL_KEYS);
  const savingThrows = emptyProficiencies(ABILITIES);
  const skillList = arr(draft.skillProficiencies);
  const saveList = arr(draft.savingThrowProficiencies);

  if (skillList.length > 0) {
    for (const k of skillList.map(skillKey)) if (k) skills[k].proficient = true;
  } else {
    // Old shape: a skills map with proficient flags.
    for (const [k, v] of Object.entries(obj(draft.skills))) {
      const key = skillKey(k);
      if (key) skills[key].proficient = !!obj(v).proficient;
    }
  }
  if (saveList.length > 0) {
    for (const k of saveList.map(abilityKey)) if (k) savingThrows[k].proficient = true;
  } else {
    for (const [k, v] of Object.entries(obj(draft.savingThrows))) {
      const key = abilityKey(k);
      if (key) savingThrows[key].proficient = !!obj(v).proficient;
    }
  }

  const character: DerivableCharacter = {
    ...base,
    strengthMod: '',
    dexterityMod: '',
    constitutionMod: '',
    intelligenceMod: '',
    wisdomMod: '',
    charismaMod: '',
    initiative: '',
    proficiencyBonus: '',
    classes,
    currentHitPoints: base.hitPointMaximum,
    temporaryHitPoints: '',
    features: arr(draft.features)
      .map(toFeature)
      .filter((f): f is Feature => !!f),
    featuresAndTraits: '',
    attacks: arr(draft.attacks)
      .map(toAttack)
      .filter((a): a is Attack => !!a),
    skills,
    savingThrows,
    cantrips: arr(draft.cantrips)
      .map(toSpell)
      .filter((s): s is Spell => !!s),
    spells: arr(draft.spells)
      .map(toSpell)
      .filter((s): s is Spell => !!s),
    initiativeBonus: Number(draft.initiativeBonus) || 0,
    ...readProficiencies(draft),
  };

  const playStyle = toPlayStyle(draft.playStyle);
  if (playStyle) character.playStyle = playStyle;

  // Expertise needs the proficiency bonus, which needs the classes set above.
  const pb = proficiencyBonusFor(character);
  for (const k of arr(draft.expertise).map(skillKey)) {
    if (k) skills[k] = { ...skills[k], proficient: true, bonus: pb };
  }

  return syncSingleClassFields(character) as DerivableCharacter;
}

/** Fields a level-up's `set` may replace. */
const SETTABLE = new Set<string>([...STRING_FIELDS, 'classes', 'initiativeBonus']);

/** Appends items, replacing any existing item with the same name. */
function upsertByName<T extends { name: string }>(list: T[], added: T[]): T[] {
  const kept = list.filter((item) => !added.some((a) => sameName(a.name, item.name)));
  return [...kept, ...added];
}

/** Appends items whose name isn't already in the list. */
function appendNew<T extends { name: string }>(list: T[], added: T[]): T[] {
  return [...list, ...added.filter((a) => !list.some((item) => sameName(item.name, a.name)))];
}

const removeByName = <T extends { name: string }>(list: T[], names: unknown[]): T[] =>
  list.filter((item) => !names.some((n) => sameName(str(n), item.name)));

/**
 * Merges a level-up change set into an existing character. Fields the change set doesn't
 * name keep their exact value. Returns the merged character (derived numbers not yet
 * recalculated) and the names of spells it added, so only those need looking up.
 */
export function applyLevelUp(
  existing: CharacterData,
  change: Reply,
): { character: DerivableCharacter; addedSpellNames: Set<string> } {
  const set = obj(change.set);
  const add = obj(change.add);
  const remove = obj(change.remove);
  const merged: DerivableCharacter = structuredClone(existing);
  const writable = merged as unknown as Reply;

  for (const [key, value] of Object.entries(set)) {
    if (!SETTABLE.has(key)) continue;
    if (key === 'classes') {
      const classes = toClasses(value);
      if (classes.length > 0) merged.classes = classes;
    } else if (key === 'initiativeBonus') {
      merged.initiativeBonus = Number(value) || 0;
    } else {
      writable[key] = str(value);
    }
  }

  // Each of these is sent complete, so it replaces the old one.
  Object.assign(merged, readProficiencies(set));

  // Without a usable new play style, the character keeps the one it had.
  const playStyle = toPlayStyle(change.playStyle) || toPlayStyle(set.playStyle);
  if (playStyle) merged.playStyle = playStyle;

  // Raise current HP by as much as the maximum went up.
  if ('hitPointMaximum' in set) {
    const gained =
      (parseInt(merged.hitPointMaximum) || 0) - (parseInt(existing.hitPointMaximum) || 0);
    if (gained > 0) {
      merged.currentHitPoints = String((parseInt(existing.currentHitPoints) || 0) + gained);
    }
  }

  const addedCantrips = arr(add.cantrips)
    .map(toSpell)
    .filter((s): s is Spell => !!s);
  const addedSpells = arr(add.spells)
    .map(toSpell)
    .filter((s): s is Spell => !!s);

  merged.features = upsertByName(
    removeByName(merged.features ?? [], arr(remove.features)),
    arr(add.features)
      .map(toFeature)
      .filter((f): f is Feature => !!f),
  );
  merged.attacks = upsertByName(
    removeByName(merged.attacks ?? [], arr(remove.attacks)),
    arr(add.attacks)
      .map(toAttack)
      .filter((a): a is Attack => !!a),
  );
  merged.cantrips = appendNew(
    removeByName(merged.cantrips ?? [], arr(remove.cantrips)),
    addedCantrips,
  );
  merged.spells = appendNew(removeByName(merged.spells ?? [], arr(remove.spells)), addedSpells);

  const skills = { ...(merged.skills ?? {}) };
  const saves = { ...(merged.savingThrows ?? {}) };
  const entry = (map: Record<string, Proficiency>, k: string) =>
    map[k] ?? { proficient: false, value: '' };
  for (const k of arr(add.skillProficiencies).map(skillKey)) {
    if (k) skills[k] = { ...entry(skills, k), proficient: true };
  }
  for (const k of arr(remove.skillProficiencies).map(skillKey)) {
    if (k) skills[k] = { ...entry(skills, k), proficient: false };
  }
  for (const k of arr(remove.expertise).map(skillKey)) {
    if (k) {
      const rest = { ...entry(skills, k) };
      delete rest.bonus;
      skills[k] = rest;
    }
  }
  for (const k of arr(add.savingThrowProficiencies).map(abilityKey)) {
    if (k) saves[k] = { ...entry(saves, k), proficient: true };
  }
  merged.skills = skills;
  merged.savingThrows = saves;

  // Expertise uses the proficiency bonus at the new level.
  const pb = proficiencyBonusFor(merged);
  for (const k of arr(add.expertise).map(skillKey)) {
    if (k) skills[k] = { ...entry(skills, k), proficient: true, bonus: pb };
  }

  const hadSpell = (name: string) =>
    [...(existing.cantrips ?? []), ...(existing.spells ?? [])].some((s) => sameName(s.name, name));
  const addedSpellNames = new Set(
    [...addedCantrips, ...addedSpells].map((s) => s.name).filter((n) => !hadSpell(n)),
  );

  return {
    character: syncSingleClassFields(merged) as DerivableCharacter,
    addedSpellNames,
  };
}
