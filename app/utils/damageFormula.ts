/**
 * Reads damage and healing text such as "1d8 + 4 slashing + 2d6 fire (+2 while raging)".
 * It reads all of the text or none of it: skipping a part would give a believable wrong number.
 */

/** Dice or a flat amount. `sign` is -1 when it is subtracted. */
export type DamageTerm = { sign: 1 | -1 } & ({ count: number; sides: number } | { amount: number });

export interface DamageGroup {
  /** "slashing", or "" when the text names no type. */
  type: string;
  terms: DamageTerm[];
}

export interface DamageAmount {
  groups: DamageGroup[];
  /** Texts from brackets, which aren't rolled. */
  notes: string[];
}

export const DAMAGE_TYPES = new Set([
  'acid',
  'bludgeoning',
  'cold',
  'fire',
  'force',
  'lightning',
  'necrotic',
  'piercing',
  'poison',
  'psychic',
  'radiant',
  'slashing',
  'thunder',
]);

/** Words that change nothing about the roll. Any other word makes the text unreadable. */
const OTHER_WORDS = new Set([
  'damage',
  'magical',
  'magic',
  'nonmagical',
  'silvered',
  'healing',
  'hp',
  'hit',
  'points',
  'temporary',
  'temp',
  'or',
  'and',
]);

const MAX_DICE = 100;
const MAX_SIDES = 1000;
const MAX_AMOUNT = 9999;

/** Takes out the text in brackets. Returns null when a bracket has no pair. */
function splitNotes(text: string): { formula: string; notes: string[] } | null {
  let formula = '';
  let note = '';
  let depth = 0;
  const notes: string[] = [];
  for (const char of text) {
    if (char === ')') {
      depth--;
      if (depth < 0) return null;
      if (depth === 0) {
        if (note.trim()) notes.push(note.trim());
        note = '';
        formula += ' ';
        continue;
      }
    }
    if (depth > 0) note += char;
    else if (char !== '(') formula += char;
    if (char === '(') depth++;
  }
  return depth === 0 ? { formula, notes } : null;
}

/** Dice, a number, a word or an operator, after any spaces and slashes. */
const TOKEN = /[\s/]*(?:(\d*)d(\d+)|(\d+)|([a-z]+)|([+-]))/y;

export function parseDamage(text: string): DamageAmount | null {
  const split = splitNotes(text);
  if (!split) return null;
  const formula = split.formula.toLowerCase().replace(/[−–]/g, '-').trim();
  if (!formula) return null;

  const terms: { term: DamageTerm; types: string[] }[] = [];
  let sign: 1 | -1 | null = 1; // null after a term, until the next "+" or "-"
  let first = true;
  TOKEN.lastIndex = 0;
  while (TOKEN.lastIndex < formula.length) {
    const match = TOKEN.exec(formula);
    if (!match) return null;
    const [, count, sides, amount, word, operator] = match;
    if (operator || word === 'plus') {
      // Two operators in a row, except one sign at the very start
      if (sign !== null && !(first && operator)) return null;
      sign = operator === '-' ? -1 : 1;
    } else if (word) {
      if (sign !== null) return null;
      if (DAMAGE_TYPES.has(word)) terms[terms.length - 1].types.push(word);
      else if (!OTHER_WORDS.has(word)) return null;
    } else {
      if (sign === null) return null;
      const term: DamageTerm = sides
        ? { sign, count: count ? Number(count) : 1, sides: Number(sides) }
        : { sign, amount: Number(amount) };
      const inRange =
        'sides' in term
          ? term.count >= 1 && term.count <= MAX_DICE && term.sides >= 2 && term.sides <= MAX_SIDES
          : term.amount <= MAX_AMOUNT;
      if (!inRange) return null;
      terms.push({ term, types: [] });
      sign = null;
    }
    first = false;
  }
  if (sign !== null) return null;

  return { groups: groupByType(terms), notes: split.notes };
}

/** A type covers the terms before it that have none. Terms after the last type join its group. */
function groupByType(terms: { term: DamageTerm; types: string[] }[]): DamageGroup[] {
  const groups: DamageGroup[] = [];
  let untyped: DamageTerm[] = [];
  for (const { term, types } of terms) {
    untyped.push(term);
    if (types.length === 0) continue;
    const type = [...new Set(types)].join('/');
    const last = groups[groups.length - 1];
    if (last?.type === type) last.terms.push(...untyped);
    else groups.push({ type, terms: untyped });
    untyped = [];
  }
  if (untyped.length > 0) {
    if (groups.length > 0) groups[groups.length - 1].terms.push(...untyped);
    else groups.push({ type: '', terms: untyped });
  }
  return groups;
}

/** The size of the first die in the text, such as 12 for a greataxe. */
export function firstDieSides(text: string): number | null {
  for (const { terms } of parseDamage(text)?.groups ?? []) {
    for (const term of terms) if ('sides' in term) return term.sides;
  }
  return null;
}
