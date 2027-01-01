import type { CharacterData } from '~/types/character';
import {
  DAMAGE_TYPES,
  parseDamage,
  type DamageAmount,
  type DamageTerm,
} from '~/utils/damageFormula';

/**
 * Reads from a spell's own text how its dice grow. It reads one clear increase or nothing: a guess
 * would give a believable wrong number.
 */

type Spell = CharacterData['spells'][number];

export interface Growth {
  /** Added at each step: dice, or a flat amount. */
  term: DamageTerm;
  /** Slot levels for each step. */
  per: 1 | 2;
  /** The part of the damage that grows, when the text names one. */
  type?: string;
  /** The slot level after which it grows, when the text names one. */
  above?: number;
}

/** Some texts of the SRD service have the letter l in "1dl0". */
const fixTypos = (text: string) => text.replace(/(\d)dl0\b/g, '$1d10');

const INCREASE = /\bincreases?\b|\badditional\b|\bone more\b|\binstead\b/gi;
const GROWTH =
  /([^.]*)\bincreases? by (?:(\d+)d(\d+)|(\d+)) (?:for (?:each|every( two)?)|per) (?:slot levels?(?: above(?: the)? (\d)(?:st|nd|rd|th))?|level of higher spell slot)\b/i;

/** The one increase of damage or healing in an "At Higher Levels" text, or null. */
export function readGrowth(text: string | undefined): Growth | null {
  const fixed = fixTypos(text ?? '');
  if (fixed.match(INCREASE)?.length !== 1) return null;
  const match = fixed.match(GROWTH);
  if (!match) return null;
  const [, before, count, sides, amount, two, above] = match;
  // What grows is in the last part: "..., the cold damage increases by".
  const subject = before.split(',').pop()!.toLowerCase().replace('or higher', '');
  if (!/\b(damage|healing|hit points)\b/.test(subject)) return null;
  if (/\b(or|both|maximum|temporary)\b/.test(subject)) return null;
  const type = [...DAMAGE_TYPES].find((t) => new RegExp(`\\b${t}\\b`).test(subject));
  return {
    term: sides
      ? { sign: 1, count: Number(count), sides: Number(sides) }
      : { sign: 1, amount: Number(amount) },
    per: two ? 2 : 1,
    ...(type && { type }),
    ...(above && { above: Number(above) }),
  };
}

/** An amount as text that `parseDamage` reads the same way. */
export function formatDamage({ groups, notes }: DamageAmount): string {
  let text = '';
  for (const { type, terms } of groups) {
    for (const term of terms) {
      const shown = 'sides' in term ? `${term.count}d${term.sides}` : String(term.amount);
      if (!text) text = term.sign < 0 ? `-${shown}` : shown;
      else text += ` ${term.sign < 0 ? '-' : '+'} ${shown}`;
    }
    if (type) text += ` ${type}`;
  }
  return [text, ...notes.map((note) => `(${note})`)].join(' ');
}

/**
 * The formula of a spell of `level` when cast with a slot of `slot`. Null when it isn't clear
 * which part grows.
 */
export function grow(formula: string, growth: Growth, level: number, slot: number): string | null {
  const amount = parseDamage(formula);
  if (!amount) return null;
  const { term, per, type, above = level } = growth;
  const [only] = amount.groups;
  const untyped = amount.groups.length === 1 && !only.type;
  const parts = type && !untyped ? amount.groups.filter((g) => g.type === type) : amount.groups;
  const steps = Math.max(0, Math.floor((slot - above) / per));

  if ('sides' in term) {
    const dice = parts.flatMap(({ terms }) =>
      terms.flatMap((t, i) => ('sides' in t && t.sign > 0 ? [{ terms, t, i }] : [])),
    );
    if (dice.length !== 1) return null;
    if (steps === 0) return formula;
    const [{ terms, t, i }] = dice;
    const added = term.count * steps;
    if (t.sides === term.sides) t.count += added;
    else terms.splice(i + 1, 0, { ...term, count: added });
  } else {
    if (parts.length !== 1) return null;
    if (steps === 0) return formula;
    const added = term.amount * steps;
    const flat = parts[0].terms.find((t) => 'amount' in t && t.sign > 0);
    if (flat && 'amount' in flat) flat.amount += added;
    else parts[0].terms.push({ sign: 1, amount: added });
  }
  return formatDamage(amount);
}

const SCALING =
  /increases by (\d+)d(\d+) when you reach 5th level \((\d+)d\2\),? 11th level \((\d+)d\2\),? and 17th level \((\d+)d\2\)/gi;

/**
 * A cantrip's damage at the character's level, whatever level it was saved at. Only one of the
 * cantrip's own amounts is replaced: anything else was typed by hand. `known` says whether the
 * text tells how the cantrip grows.
 */
export function cantripDamage(
  spell: Pick<Spell, 'damage' | 'description' | 'higherLevels'>,
  totalLevel: number,
): { damage: string | undefined; known: boolean } {
  const { damage } = spell;
  const text = fixTypos(`${spell.description ?? ''} ${spell.higherLevels ?? ''}`);
  // The same sentence can be in both fields.
  const found = new Map([...text.matchAll(SCALING)].map((m) => [m[0].toLowerCase(), m]));
  if (found.size !== 1) return { damage, known: false };
  const [match] = found.values();
  const [step, sides, at5, at11, at17] = match.slice(1).map(Number);
  const counts = [at5 - step, at5, at11, at17];

  const amount = parseDamage(damage ?? '');
  const terms = amount?.groups.flatMap((group) => group.terms) ?? [];
  const [die] = terms;
  const standard =
    terms.length === 1 && 'sides' in die && die.sides === sides && counts.includes(die.count);
  if (amount && standard) {
    die.count = counts[totalLevel >= 17 ? 3 : totalLevel >= 11 ? 2 : totalLevel >= 5 ? 1 : 0];
    return { damage: formatDamage(amount), known: true };
  }
  return { damage, known: true };
}
