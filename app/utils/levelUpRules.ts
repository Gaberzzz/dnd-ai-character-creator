// The rules of a level-up, and the player's choices for it. The form uses this for live results,
// and the server uses it for the real ones, so the two can't disagree.
// Rules and sources: specs/008-guided-level-up/research.md
import type { CharacterClass, CharacterData, RulesEdition } from '~/types/character';
import { ABILITIES, type Ability } from '~/utils/characterDerive';
import {
  calculateModifier,
  getHitDiceByClass,
  HIT_DIE_SIZES,
  hitDieOf,
  normalizeCharacterData,
  syncSingleClassFields,
} from '~/utils/characterUtils';

export const MAX_NOTES_LENGTH = 2000;
const MAX_NAME_LENGTH = 100;
const MAX_LEVEL = 20;
const SCORE_LIMIT = 20;
const EPIC_BOON_LIMIT = 30;

// ─── Choices ────────────────────────────────────────────────────────────────

/** Points added to abilities: 2 in total. */
export type Asi = Partial<Record<Ability, number>>;

export interface FeatIncrease {
  ability: Ability;
  amount: number;
}

export interface FeatChoice {
  /** Null asks the AI for suggestions. */
  name: string | null;
  increase: FeatIncrease | null;
  epicBoon: boolean;
}

export type Advancement =
  | { kind: 'asi'; asi: Asi }
  | { kind: 'feat'; feat: FeatChoice }
  | { kind: 'both'; asi: Asi; feat: FeatChoice };

/** `other` marks a class typed by the player, so the form keeps showing the name field. */
export type LevelUpTarget = { index: number } | { newClass: string; other?: boolean };
export type FixableField = Ability | 'hitPointMaximum';

export interface LevelUpChoices {
  edition: RulesEdition;
  target: LevelUpTarget | null;
  /** Hit dice of classes the app doesn't know, by lowercase name. */
  hitDice: Record<string, number>;
  requirementsWaived: boolean;
  hp: { method: 'average' } | { method: 'roll'; roll: number | null };
  /** Null means worked out by the app. */
  hpBonus: number | null;
  advancement: Advancement | null;
  houseRules: boolean;
  dmBonus: Exclude<Advancement, { kind: 'both' }> | null;
  /** Values for scores or hit points that can't be read. */
  fixes: Partial<Record<FixableField, number | null>>;
  notes: string;
}

export const QUESTION_KINDS = ['subclass', 'feat', 'spells', 'other'] as const;
export type QuestionKind = (typeof QUESTION_KINDS)[number];

export interface Answer {
  kind: QuestionKind;
  question: string;
  answer: string[];
  increase?: FeatIncrease | null;
}

/** A problem with the choices, and the part of the form it belongs to. */
export interface ChoiceProblem {
  field: string;
  message: string;
}

// ─── Tables ─────────────────────────────────────────────────────────────────

const key = (name: string) => name.trim().toLowerCase();

const ADVANCEMENT_LEVELS = [4, 8, 12, 16, 19];
const EXTRA_ADVANCEMENT_LEVELS: Record<string, number[]> = { fighter: [6, 14], rogue: [10] };

/** Abilities that must be 13: every group, and any one ability within a group. */
const REQUIREMENTS: Record<string, Ability[][]> = {
  barbarian: [['strength']],
  bard: [['charisma']],
  cleric: [['wisdom']],
  druid: [['wisdom']],
  fighter: [['strength', 'dexterity']],
  monk: [['dexterity'], ['wisdom']],
  paladin: [['strength'], ['charisma']],
  ranger: [['dexterity'], ['wisdom']],
  rogue: [['dexterity']],
  sorcerer: [['charisma']],
  warlock: [['charisma']],
  wizard: [['intelligence']],
  artificer: [['intelligence']],
};

export const KNOWN_CLASSES = [
  'Artificer',
  'Barbarian',
  'Bard',
  'Cleric',
  'Druid',
  'Fighter',
  'Monk',
  'Paladin',
  'Ranger',
  'Rogue',
  'Sorcerer',
  'Warlock',
  'Wizard',
];

const EARLY_SUBCLASS_2014: Record<string, number> = {
  cleric: 1,
  sorcerer: 1,
  warlock: 1,
  druid: 2,
  wizard: 2,
};

export function grantsAdvancement(className: string, classLevel: number): boolean {
  return (
    ADVANCEMENT_LEVELS.includes(classLevel) ||
    (EXTRA_ADVANCEMENT_LEVELS[key(className)] ?? []).includes(classLevel)
  );
}

export const allowsEpicBoon = (classLevel: number, edition: RulesEdition): boolean =>
  edition === '2024' && classLevel === 19;

/** Whether this class level grants a subclass. Always false for a class the app doesn't know. */
export function subclassDue(className: string, classLevel: number, edition: RulesEdition): boolean {
  const name = key(className);
  if (!(name in REQUIREMENTS)) return false;
  return classLevel === (edition === '2014' ? (EARLY_SUBCLASS_2014[name] ?? 3) : 3);
}

/** The scores a class raises by itself at level 20, by 4 each. */
export function levelTwentyIncrease(
  className: string,
  classLevel: number,
  edition: RulesEdition,
): { abilities: Ability[]; limit: number } | null {
  if (classLevel !== 20) return null;
  if (key(className) === 'barbarian') {
    return { abilities: ['strength', 'constitution'], limit: edition === '2014' ? 24 : 25 };
  }
  if (key(className) === 'monk' && edition === '2024') {
    return { abilities: ['dexterity', 'wisdom'], limit: 25 };
  }
  return null;
}

// ─── Reading the character ──────────────────────────────────────────────────

export const classesOf = (character: CharacterData): CharacterClass[] =>
  normalizeCharacterData(character).classes ?? [];

const totalLevelOf = (character: CharacterData) =>
  classesOf(character).reduce((sum, cls) => sum + cls.level, 0);

const readNumber = (value: unknown): number | null => {
  const n = parseInt(String(value ?? ''), 10);
  return n > 0 ? n : null;
};

/** The scores and hit points the app can't read, which the player has to give. */
export const unreadableFields = (character: CharacterData): FixableField[] =>
  [...ABILITIES, 'hitPointMaximum' as const].filter((f) => readNumber(character[f]) === null);

const valueOf = (character: CharacterData, choices: LevelUpChoices, field: FixableField) =>
  readNumber(character[field]) ?? choices.fixes[field] ?? null;

export type Scores = Record<Ability, number>;

/** The scores before this level-up. An unreadable one counts as 10 until it is given. */
const startingScores = (character: CharacterData, choices: LevelUpChoices): Scores =>
  Object.fromEntries(ABILITIES.map((a) => [a, valueOf(character, choices, a) ?? 10])) as Scores;

export interface ResolvedTarget {
  name: string;
  /** The level in this class after the level-up. */
  level: number;
  /** Undefined until the player gives it, for a class the app doesn't know. */
  die: number | undefined;
  /** Position in the character's classes, or null for a new class. */
  index: number | null;
  subclass: string;
}

const dieOf = (cls: Pick<CharacterClass, 'name' | 'hitDie'>, choices: LevelUpChoices) =>
  hitDieOf(cls) ?? choices.hitDice[key(cls.name)];

/** The class that gains a level, or null while none is chosen. */
export function resolveTarget(
  character: CharacterData,
  choices: LevelUpChoices,
): ResolvedTarget | null {
  const { target } = choices;
  if (!target) return null;
  if ('newClass' in target) {
    const name = target.newClass.trim();
    if (!name) return null;
    return { name, level: 1, die: dieOf({ name }, choices), index: null, subclass: '' };
  }
  const cls = classesOf(character)[target.index];
  if (!cls) return null;
  return {
    name: cls.name,
    level: cls.level + 1,
    die: dieOf(cls, choices),
    index: target.index,
    subclass: cls.subclass ?? '',
  };
}

/** Names of the classes, new one included, whose hit die the app doesn't know. */
export function classesWithoutHitDie(character: CharacterData, choices: LevelUpChoices): string[] {
  const target = resolveTarget(character, choices);
  return [
    ...classesOf(character).filter((cls) => !hitDieOf(cls)),
    ...(target?.index === null ? [target] : []).filter((cls) => !hitDieOf({ name: cls.name })),
  ].map((cls) => cls.name);
}

const abilityName = (a: Ability) => a[0].toUpperCase() + a.slice(1);

/** Multiclass requirements the character doesn't meet, and classes the app can't check. */
export function requirementProblems(
  character: CharacterData,
  choices: LevelUpChoices,
): { unmet: string[]; unknown: string[] } {
  const target = resolveTarget(character, choices);
  const current = classesOf(character);
  if (!target || target.index !== null || current.length === 0) return { unmet: [], unknown: [] };
  const scores = startingScores(character, choices);
  const names = [target.name, ...current.map((cls) => cls.name)];
  return {
    unmet: names.flatMap((name) =>
      (REQUIREMENTS[key(name)] ?? [])
        .filter((group) => group.every((a) => scores[a] < 13))
        .map((group) => `${name} needs ${group.map(abilityName).join(' or ')} 13`),
    ),
    unknown: names.filter((name) => !(key(name) in REQUIREMENTS)),
  };
}

// ─── Ability scores ─────────────────────────────────────────────────────────

/** The feats in the choices, in the order they are applied. */
export const chosenFeats = (choices: LevelUpChoices): FeatChoice[] =>
  [choices.advancement, choices.dmBonus].flatMap((a) => (a && a.kind !== 'asi' ? [a.feat] : []));

/**
 * The scores at each step: before the level-up, then after the level's own choice, the DM
 * bonus and the level 20 increase.
 */
export function scoreSteps(character: CharacterData, choices: LevelUpChoices) {
  const problems: ChoiceProblem[] = [];
  const raise = (
    scores: Scores,
    ability: Ability,
    amount: number,
    limit: number,
    field: string,
  ) => {
    if (scores[ability] + amount > limit) {
      problems.push({ field, message: `${abilityName(ability)} can't go above ${limit}.` });
    }
    return { ...scores, [ability]: scores[ability] + amount };
  };
  const applyAsi = (scores: Scores, asi: Asi, field: string) =>
    ABILITIES.reduce(
      (acc, a) => (asi[a] ? raise(acc, a, asi[a], SCORE_LIMIT, field) : acc),
      scores,
    );
  const applyFeat = (scores: Scores, feat: FeatChoice, field: string) => {
    if (!feat.increase) return scores;
    const { ability, amount } = feat.increase;
    return raise(scores, ability, amount, feat.epicBoon ? EPIC_BOON_LIMIT : SCORE_LIMIT, field);
  };
  const applyBoth = (scores: Scores, a: Advancement | null, field: string) => {
    const afterAsi = a && a.kind !== 'feat' ? applyAsi(scores, a.asi, field) : scores;
    const afterFeat = a && a.kind !== 'asi' ? applyFeat(afterAsi, a.feat, field) : afterAsi;
    return { afterAsi, afterFeat };
  };

  const start = startingScores(character, choices);
  const own = applyBoth(start, choices.advancement, 'advancement');
  const dm = applyBoth(own.afterFeat, choices.dmBonus, 'dmBonus');
  let final = dm.afterFeat;

  const target = resolveTarget(character, choices);
  const twenty = target && levelTwentyIncrease(target.name, target.level, choices.edition);
  for (const a of twenty?.abilities ?? []) {
    // Never lowers a score that is already past the limit.
    final = { ...final, [a]: Math.max(final[a], Math.min(final[a] + 4, twenty!.limit)) };
  }
  return { start, afterAsi: own.afterAsi, beforeDmBonus: own.afterFeat, final, problems };
}

// ─── Hit points ─────────────────────────────────────────────────────────────

export const averageRoll = (die: number) => die / 2 + 1;

/** "Tough (Feat)" and "Feat: Tough" → "tough" */
const featureKey = (name: string) =>
  name
    .toLowerCase()
    .replace(/\(.*?\)/g, '')
    .replace(/^\s*(origin |general )?feat\s*:/, '')
    .trim();

/**
 * Extra hit points from features the app knows. `gained` names the features this level-up
 * adds, which count for every level so far.
 */
export function automaticHpBonus(
  character: CharacterData,
  target: ResolvedTarget,
  gained: string[],
): number {
  const held = new Set((character.features ?? []).map((f) => featureKey(f.name)));
  const added = new Set(gained.map(featureKey));
  let bonus = 0;
  if (held.has('tough')) bonus += 2;
  else if (added.has('tough')) bonus += 2 * (totalLevelOf(character) + 1);
  if (held.has('dwarven toughness')) bonus += 1;
  if (key(target.name) === 'sorcerer') {
    if (held.has('draconic resilience')) bonus += 1;
    else if (added.has('draconic resilience')) bonus += target.level;
  }
  return bonus;
}

const isWhole = (n: unknown, min: number, max: number): n is number =>
  Number.isInteger(n) && (n as number) >= min && (n as number) <= max;

/** Maximum hit points before and after, or null while something needed is missing. */
export function hitPointResult(
  character: CharacterData,
  choices: LevelUpChoices,
): { before: number; after: number; bonus: number } | null {
  const target = resolveTarget(character, choices);
  const before = valueOf(character, choices, 'hitPointMaximum');
  if (!target?.die || !before) return null;
  const rolled = choices.hp.method === 'average' ? averageRoll(target.die) : choices.hp.roll;
  if (!isWhole(rolled, 1, target.die)) return null;

  const { start, final } = scoreSteps(character, choices);
  const oldMod = calculateModifier(start.constitution);
  const newMod = calculateModifier(final.constitution);
  const featNames = chosenFeats(choices).flatMap((f) => (f.name ? [f.name] : []));
  const bonus = choices.hpBonus ?? automaticHpBonus(character, target, featNames);
  const gain = Math.max(1, rolled + newMod) + (newMod - oldMod) * totalLevelOf(character) + bonus;
  return { before, after: before + gain, bonus };
}

// ─── Checking the choices ───────────────────────────────────────────────────

export const FIELD_LABELS: Record<FixableField, string> = {
  strength: 'Strength',
  dexterity: 'Dexterity',
  constitution: 'Constitution',
  intelligence: 'Intelligence',
  wisdom: 'Wisdom',
  charisma: 'Charisma',
  hitPointMaximum: 'Maximum hit points',
};

/** Everything wrong with the choices, in the order the form shows its fields. */
export function validateChoices(
  character: CharacterData,
  choices: LevelUpChoices,
): ChoiceProblem[] {
  const problems: ChoiceProblem[] = [];
  const add = (field: string, message: string) => problems.push({ field, message });
  const classes = classesOf(character);

  if (totalLevelOf(character) >= MAX_LEVEL) add('class', 'This character is at level 20 already.');

  const target = resolveTarget(character, choices);
  if (!target) {
    add('class', 'Choose which class gains the level.');
  } else if (target.index === null) {
    if (classes.some((cls) => key(cls.name) === key(target.name))) {
      add('class', `This character already has ${target.name} levels. Pick it from the list.`);
    }
    if (target.name.length > MAX_NAME_LENGTH) add('class', 'That class name is too long.');
  }

  for (const name of classesWithoutHitDie(character, choices)) {
    if (!HIT_DIE_SIZES.some((d) => d === choices.hitDice[key(name)])) {
      add(`hitDie:${key(name)}`, `Choose the hit die of ${name}.`);
    }
  }

  if (requirementProblems(character, choices).unmet.length > 0 && !choices.requirementsWaived) {
    add('requirements', 'Your DM has to allow this.');
  }

  for (const field of unreadableFields(character)) {
    const max = field === 'hitPointMaximum' ? 9999 : 30;
    if (!isWhole(choices.fixes[field], 1, max)) {
      add(`fix:${field}`, `Enter ${FIELD_LABELS[field].toLowerCase()}, from 1 to ${max}.`);
    }
  }

  if (choices.hp.method === 'roll') {
    const max = target?.die ?? 12;
    if (!isWhole(choices.hp.roll, 1, max)) add('hp', `Enter your roll, from 1 to ${max}.`);
  }
  if (choices.hpBonus !== null && !isWhole(choices.hpBonus, 0, 500)) {
    add('hpBonus', 'Enter a whole number from 0 to 500.');
  }

  const checkAdvancement = (a: Advancement, field: string) => {
    if (a.kind !== 'feat') {
      const points = Object.values(a.asi).filter((n) => n);
      const whole = points.every((n) => isWhole(n, 1, 2));
      if (!whole || points.reduce((sum, n) => sum + n, 0) !== 2) {
        add(field, 'Add 2 to one ability score, or 1 to each of two.');
      }
    }
    if (a.kind !== 'asi') {
      const { name, increase, epicBoon } = a.feat;
      if (name !== null && !name.trim()) {
        add(field, 'Enter the name of the feat, or ask for suggestions.');
      }
      if (name && name.length > MAX_NAME_LENGTH) add(field, 'That feat name is too long.');
      if (increase && !(ABILITIES.includes(increase.ability) && isWhole(increase.amount, 1, 2))) {
        add(field, 'A feat can raise one ability score by 1 or 2.');
      }
      if (epicBoon && !(target && allowsEpicBoon(target.level, choices.edition))) {
        add(field, 'Epic Boons need class level 19 and the 2024 rules.');
      }
    }
  };

  const grants = !!target && grantsAdvancement(target.name, target.level);
  if (grants && !choices.advancement) {
    add('advancement', 'Choose an ability score improvement or a feat.');
  } else if (choices.advancement) {
    if (target && !grants) add('advancement', 'This level grants no ability scores or feat.');
    if (choices.advancement.kind === 'both' && !choices.houseRules) {
      add('advancement', 'Taking both needs DM house rules.');
    }
    checkAdvancement(choices.advancement, 'advancement');
  }
  if (choices.dmBonus) {
    if (!choices.houseRules) add('dmBonus', 'A DM bonus needs DM house rules.');
    checkAdvancement(choices.dmBonus, 'dmBonus');
  }
  problems.push(...scoreSteps(character, choices).problems);

  if (choices.notes.length > MAX_NOTES_LENGTH) {
    add('notes', `Keep the notes under ${MAX_NOTES_LENGTH} characters.`);
  }
  return problems;
}

/** Drops the choices that no longer apply after the class, edition or house rules changed. */
export function pruneChoices(character: CharacterData, choices: LevelUpChoices): LevelUpChoices {
  const target = resolveTarget(character, choices);
  const epicAllowed = !!target && allowsEpicBoon(target.level, choices.edition);
  const applies = (a: Advancement) => a.kind === 'asi' || !a.feat.epicBoon || epicAllowed;

  let { advancement, dmBonus } = choices;
  if (advancement) {
    const grants = !!target && grantsAdvancement(target.name, target.level);
    const allowed = advancement.kind !== 'both' || choices.houseRules;
    if (!grants || !allowed || !applies(advancement)) advancement = null;
  }
  if (dmBonus && (!choices.houseRules || !applies(dmBonus))) dmBonus = null;
  return { ...choices, advancement, dmBonus };
}

// ─── Applying the choices ───────────────────────────────────────────────────

export interface ResolvedChoices {
  /** The choices, with the feats the player has picked since. */
  choices: LevelUpChoices;
  /** The subclass the player answered, if any. */
  subclass: string | null;
  /** What the AI still has to ask about. */
  openFeats: FeatChoice[];
  subclassOpen: boolean;
}

/** Puts the answers to the AI's questions into the choices. */
export function resolveChoices(
  character: CharacterData,
  choices: LevelUpChoices,
  answers: Answer[],
): ResolvedChoices {
  const resolved = structuredClone(choices);
  const target = resolveTarget(character, choices);
  let subclass: string | null = null;
  for (const { kind, answer, increase } of answers) {
    const text = answer[0]?.trim();
    if (!text) continue;
    if (kind === 'subclass' && target && !target.subclass.trim()) subclass = text;
    if (kind === 'feat') {
      const open = chosenFeats(resolved).find((feat) => feat.name === null);
      if (open) Object.assign(open, { name: text, increase: increase ?? null });
    }
  }
  return {
    choices: resolved,
    subclass,
    openFeats: chosenFeats(resolved).filter((feat) => feat.name === null),
    subclassOpen:
      !!target &&
      !subclass &&
      !target.subclass.trim() &&
      subclassDue(target.name, target.level, choices.edition),
  };
}

/** The character with every choice applied. Call it only with choices that pass validation. */
export function applyChoices(character: CharacterData, resolved: ResolvedChoices): CharacterData {
  const { choices, subclass } = resolved;
  const target = resolveTarget(character, choices);
  const hp = hitPointResult(character, choices);
  if (!target || !hp) throw new Error('The level-up choices are incomplete');

  const withDie = (cls: CharacterClass): CharacterClass => {
    const die = choices.hitDice[key(cls.name)];
    return hitDieOf(cls) || !die ? cls : { ...cls, hitDie: die };
  };
  const classes = classesOf(character).map((cls, i) =>
    withDie(
      i === target.index
        ? { ...cls, level: target.level, subclass: subclass ?? cls.subclass ?? '' }
        : cls,
    ),
  );
  if (target.index === null) {
    classes.push(withDie({ name: target.name, subclass: subclass ?? '', level: 1 }));
  }

  const { final } = scoreSteps(character, choices);
  const current = parseInt(character.currentHitPoints);
  const leveled: CharacterData = {
    ...structuredClone(character),
    ...Object.fromEntries(ABILITIES.map((a) => [a, String(final[a])])),
    classes,
    hitPointMaximum: String(hp.after),
    currentHitPoints: String(Number.isNaN(current) ? hp.after : current + hp.after - hp.before),
    rulesEdition: choices.edition,
  };
  leveled.hitDice = getHitDiceByClass(leveled);
  return syncSingleClassFields(leveled);
}

/**
 * Adds what the AI's reply left out: chosen feats it didn't describe, and hit points from
 * features that only came with it, such as Draconic Resilience.
 */
export function finishLevelUp<T extends CharacterData>(
  before: CharacterData,
  resolved: ResolvedChoices,
  merged: T,
): T {
  const { choices } = resolved;
  const features = [...(merged.features ?? [])];
  for (const { name } of chosenFeats(choices)) {
    if (name && !features.some((f) => featureKey(f.name) === featureKey(name))) {
      features.push({ name, description: '', category: 'feat' });
    }
  }
  const target = resolveTarget(before, choices);
  const applied = hitPointResult(before, choices);
  if (choices.hpBonus !== null || !target || !applied) return { ...merged, features };

  const bonus = automaticHpBonus(
    before,
    target,
    features.map((f) => f.name),
  );
  const extra = bonus - applied.bonus;
  return {
    ...merged,
    features,
    hitPointMaximum: String(parseInt(merged.hitPointMaximum) + extra),
    currentHitPoints: String(parseInt(merged.currentHitPoints) + extra),
  };
}

// ─── Reading what was posted ────────────────────────────────────────────────

const isObject = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v);
const text = (v: unknown) => (typeof v === 'string' ? v : '');
const number = (v: unknown) => (typeof v === 'number' ? v : null);
const numbers = (v: unknown, keys?: readonly string[]) =>
  Object.fromEntries(
    Object.entries(isObject(v) ? v : {}).filter(
      ([k, n]) => typeof n === 'number' && (!keys || keys.includes(k)),
    ),
  ) as Record<string, number>;

// A value that is there but damaged becomes one that fails validation, never one that passes.
const parseIncrease = (v: unknown): FeatIncrease | null =>
  v === null || v === undefined
    ? null
    : {
        ability: text(isObject(v) ? v.ability : '') as Ability,
        amount: (isObject(v) && number(v.amount)) || 0,
      };

const parseFeat = (v: unknown): FeatChoice => {
  const o = isObject(v) ? v : {};
  return {
    name: o.name === null ? null : text(o.name),
    increase: parseIncrease(o.increase),
    epicBoon: o.epicBoon === true,
  };
};

function parseAdvancement(v: unknown): Advancement | null {
  if (!isObject(v)) return null;
  const asi = numbers(v.asi, ABILITIES) as Asi;
  if (v.kind === 'asi') return { kind: 'asi', asi };
  if (v.kind === 'feat') return { kind: 'feat', feat: parseFeat(v.feat) };
  if (v.kind === 'both') return { kind: 'both', asi, feat: parseFeat(v.feat) };
  return null;
}

/** Reads posted choices of any shape, or null when they aren't an object. Never throws. */
export function parseChoices(input: unknown): LevelUpChoices | null {
  if (!isObject(input)) return null;
  const { target, hp } = input;
  const dmBonus = parseAdvancement(input.dmBonus);
  let parsedTarget: LevelUpTarget | null = null;
  if (isObject(target)) {
    if (typeof target.newClass === 'string') parsedTarget = { newClass: target.newClass };
    else if (typeof target.index === 'number') parsedTarget = { index: target.index };
  }
  return {
    edition: input.edition === '2014' ? '2014' : '2024',
    target: parsedTarget,
    hitDice: numbers(input.hitDice),
    requirementsWaived: input.requirementsWaived === true,
    hp:
      isObject(hp) && hp.method === 'average'
        ? { method: 'average' }
        : { method: 'roll', roll: isObject(hp) ? number(hp.roll) : null },
    hpBonus:
      input.hpBonus === null || input.hpBonus === undefined ? null : (number(input.hpBonus) ?? -1),
    advancement: parseAdvancement(input.advancement),
    houseRules: input.houseRules === true,
    dmBonus: dmBonus?.kind === 'both' ? null : dmBonus,
    fixes: numbers(input.fixes, [...ABILITIES, 'hitPointMaximum']),
    notes: text(input.notes),
  };
}

/** Reads posted answers, leaving out any that make no sense. Never throws. */
export function parseAnswers(input: unknown): Answer[] {
  if (!Array.isArray(input)) return [];
  return input.filter(isObject).flatMap((a) => {
    const answer = (Array.isArray(a.answer) ? a.answer : [])
      .filter((x): x is string => typeof x === 'string' && !!x.trim())
      .map((x) => x.trim());
    if (answer.length === 0) return [];
    const kind = QUESTION_KINDS.find((k) => k === a.kind) ?? 'other';
    return [
      {
        kind,
        question: text(a.question),
        answer: kind === 'spells' ? answer : answer.slice(0, 1),
        ...(kind === 'feat' ? { increase: parseIncrease(a.increase) } : {}),
      },
    ];
  });
}
