import { ABILITIES, formatSigned, type Ability } from '~/utils/characterDerive';

/** What an attack's bonus text says. The text itself is saved and printed as it was written. */
export type AttackBonus =
  | { kind: 'hit'; bonus: number }
  | { kind: 'save'; dc: number; abilities: Ability[] }
  /** Nothing that can be rolled */
  | { kind: 'text' };

const abilitiesIn = (text: string): Ability[] =>
  ABILITIES.map((ability) => ({
    ability,
    at: text.search(new RegExp(`\\b(${ability}|${ability.slice(0, 3)})\\b`)),
  }))
    .filter(({ at }) => at >= 0)
    .sort((a, b) => a.at - b.at)
    .map(({ ability }) => ability);

export function readAttackBonus(text: string | undefined): AttackBonus {
  const plain = (text ?? '').toLowerCase().replace(/[−–]/g, '-').trim();
  const hit = (bonus: string): AttackBonus => ({
    kind: 'hit',
    bonus: Number(bonus.replace(/\s/g, '')),
  });

  const toHit = plain.match(/^([+-]?\s*\d+)(?:\s*to\s+hit\b|$)/);
  if (toHit) return hit(toHit[1]);

  const abilities = abilitiesIn(plain);
  const dc = plain.match(/\bdc\s*:?\s*(\d+)\b(?!\s*[+-])/);
  if (dc) return { kind: 'save', dc: Number(dc[1]), abilities };
  if (/\bdc\b/.test(plain)) return { kind: 'text' };

  const numbers = plain.match(/[+-]?\s*\d+/g) ?? [];
  if (abilities.length > 0 && numbers.length === 1 && !/\dd\d|\bd\d/.test(plain)) {
    // "DEX 13" is a save, "STR +7" a bonus
    if (/[+-]/.test(numbers[0])) return hit(numbers[0]);
    return { kind: 'save', dc: Number(numbers[0]), abilities };
  }

  // "+7, reach 10 ft.": one signed number at the start, and nothing else to add
  const signed = plain.match(/^([+-]\s*\d+)(?!\d)([^+\-/]*)$/);
  if (signed && !/\d*d\d/.test(signed[2])) return hit(signed[1]);

  return { kind: 'text' };
}

const capitalize = (word: string) => word[0].toUpperCase() + word.slice(1);

/** An attack's bonus for the sheet, and in full words for screen readers. */
export function attackLabel(text: string | undefined): { shown: string; spoken: string } {
  const raw = (text ?? '').trim();
  const same = (label: string) => ({ shown: label, spoken: label });
  const reading = readAttackBonus(raw);
  if (reading.kind === 'hit') {
    return same(/^[+−–-]?\s*\d+$/.test(raw) ? `${formatSigned(reading.bonus)} to hit` : raw);
  }
  if (reading.kind === 'text') return same(raw);
  const { dc, abilities } = reading;
  if (abilities.length === 0) return same(`Save DC ${dc}`);
  const label = (names: string[]) => `${names.join(' or ')} save, DC ${dc}`;
  return {
    shown: label(abilities.map((ability) => ability.slice(0, 3).toUpperCase())),
    spoken: label(abilities.map(capitalize)),
  };
}
