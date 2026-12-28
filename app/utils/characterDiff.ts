import type { CharacterData } from '~/types/character';
import { ABILITIES } from '~/utils/characterDerive';
import {
  calculateSorceryPoints,
  calculateSpellSlots,
  editionOf,
  normalizeCharacterData,
  SPELL_LEVEL_LABELS,
} from '~/utils/characterUtils';

export const CHANGE_GROUPS = [
  'Class and level',
  'Hit points',
  'Ability scores',
  'Features and feats',
  'Spells',
  'Attacks',
  'Skills and saves',
  'Play style',
  'Other',
] as const;
export type ChangeGroup = (typeof CHANGE_GROUPS)[number];

/** One difference. Without `before` it was added, and without `after` it was removed. */
export interface CharacterChange {
  group: ChangeGroup;
  label: string;
  before?: string;
  after?: string;
}

const FIELD_GROUPS: Partial<Record<keyof CharacterData, ChangeGroup>> = {
  hitPointMaximum: 'Hit points',
  currentHitPoints: 'Hit points',
  temporaryHitPoints: 'Hit points',
  hitDice: 'Hit points',
  rulesEdition: 'Class and level',
  proficiencyBonus: 'Class and level',
  spellcastingAbility: 'Spells',
  spellSaveDC: 'Spells',
  spellAttackBonus: 'Spells',
  playStyle: 'Play style',
  ...Object.fromEntries(
    ABILITIES.flatMap((a) => [
      [a, 'Ability scores'],
      [`${a}Mod`, 'Ability scores'],
    ]),
  ),
};

const LABELS: Record<string, string> = {
  hitPointMaximum: 'Maximum hit points',
  spellSaveDC: 'Spell save DC',
  rulesEdition: 'Rules',
  ...Object.fromEntries(
    ABILITIES.map((a) => [`${a}Mod`, `${a[0].toUpperCase()}${a.slice(1)} modifier`]),
  ),
};

/** "animalHandling" → "Animal handling" */
const readable = (field: string) => {
  const words = field.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
  return words[0].toUpperCase() + words.slice(1);
};
const labelOf = (field: string) => LABELS[field] ?? readable(field);

/** The value as text. Missing and empty values look the same on the sheet, so both are ''. */
function show(value: unknown): string {
  if (value === undefined || value === null) return '';
  if (typeof value === 'boolean') return value ? 'yes' : 'no';
  if (typeof value !== 'object') return String(value);
  return Object.keys(value).length === 0 ? '' : JSON.stringify(value);
}

/** Old and new text, leaving out the side that is empty. */
const sides = (before: string, after: string) => ({
  ...(before ? { before } : {}),
  ...(after ? { after } : {}),
});

type Named = { name: string };

/** Compares two lists by entry name. `summary` is what an added or removed entry shows. */
function diffList<T extends Named>(
  group: ChangeGroup,
  before: T[],
  after: T[],
  summary: (item: T) => string,
): CharacterChange[] {
  const same = (a: Named, b: Named) => a.name.trim().toLowerCase() === b.name.trim().toLowerCase();
  const left = [...before];
  const changes: CharacterChange[] = [];
  for (const item of after) {
    const i = left.findIndex((old) => same(old, item));
    if (i < 0) {
      changes.push({ group, label: item.name, after: summary(item) || 'added' });
      continue;
    }
    const [old] = left.splice(i, 1);
    for (const field of new Set([...Object.keys(old), ...Object.keys(item)])) {
      const was = show(old[field as keyof T]);
      const is = show(item[field as keyof T]);
      if (was !== is) {
        changes.push({ group, label: `${item.name}: ${readable(field)}`, ...sides(was, is) });
      }
    }
  }
  return [
    ...changes,
    ...left.map((item) => ({ group, label: item.name, before: summary(item) || 'removed' })),
  ];
}

type Entries = CharacterData['skills'];

function diffProficiencies(before: Entries, after: Entries, suffix: string): CharacterChange[] {
  // The recorded bonus is bookkeeping: it shows on the sheet only through the total.
  const text = (entry: Entries[string] | undefined) =>
    entry ? `${entry.value}${entry.proficient ? ' (proficient)' : ''}` : '';
  return [...new Set([...Object.keys(before), ...Object.keys(after)])].flatMap((name) => {
    const was = text(before[name]);
    const is = text(after[name]);
    return was === is
      ? []
      : [
          {
            group: 'Skills and saves' as const,
            label: `${readable(name)}${suffix}`,
            ...sides(was, is),
          },
        ];
  });
}

/** Values the sheet works out from the class levels, which have no field of their own. */
function diffResources(before: CharacterData, after: CharacterData): CharacterChange[] {
  const read = (c: CharacterData) => {
    const { slots, warlockSlots } = calculateSpellSlots(c);
    const points = calculateSorceryPoints(c);
    return [
      ...slots.map((n, i) => [`${SPELL_LEVEL_LABELS[i]}-level spell slots`, n ? String(n) : '']),
      [
        'Pact Magic slots',
        warlockSlots
          ? `${warlockSlots.count} of ${SPELL_LEVEL_LABELS[warlockSlots.level - 1]} level`
          : '',
      ],
      ['Sorcery points', points ? String(points) : ''],
    ];
  };
  const old = read(before);
  return read(after).flatMap(([label, is], i) =>
    is === old[i][1] ? [] : [{ group: 'Spells' as const, label, ...sides(old[i][1], is) }],
  );
}

/** Every difference between two characters that the sheet shows, in the order of the groups. */
export function diffCharacters(
  oldCharacter: CharacterData,
  newCharacter: CharacterData,
): CharacterChange[] {
  const before = normalizeCharacterData(oldCharacter);
  const after = normalizeCharacterData(newCharacter);
  const changes: CharacterChange[] = [
    ...diffList(
      'Class and level',
      before.classes ?? [],
      after.classes ?? [],
      (cls) => `level ${cls.level}${cls.subclass ? `, ${cls.subclass}` : ''}`,
    ),
    ...diffList(
      'Features and feats',
      before.features ?? [],
      after.features ?? [],
      (f) => f.description,
    ),
    ...diffList('Spells', before.cantrips ?? [], after.cantrips ?? [], () => 'cantrip'),
    ...diffList('Spells', before.spells ?? [], after.spells ?? [], (s) =>
      s.level ? `level ${s.level} spell` : 'spell',
    ),
    ...diffResources(before, after),
    ...diffList('Attacks', before.attacks ?? [], after.attacks ?? [], (a) =>
      [a.atkBonus, a.damage].filter(Boolean).join(', '),
    ),
    ...diffProficiencies(before.skills ?? {}, after.skills ?? {}, ''),
    ...diffProficiencies(before.savingThrows ?? {}, after.savingThrows ?? {}, ' save'),
  ];

  const compared = new Set([
    ...['classes', 'features', 'cantrips', 'spells', 'attacks', 'skills', 'savingThrows'],
    // Copies of what is in `classes`, kept for older versions of the app.
    ...['class', 'subclass', 'level'],
  ]);
  const read = (c: CharacterData, field: string) =>
    field === 'rulesEdition' ? editionOf(c) : show(c[field as keyof CharacterData]);
  for (const field of new Set([...Object.keys(before), ...Object.keys(after)])) {
    if (compared.has(field)) continue;
    const was = read(before, field);
    const is = read(after, field);
    if (was === is) continue;
    changes.push({
      group: FIELD_GROUPS[field as keyof CharacterData] ?? 'Other',
      label: labelOf(field),
      ...sides(was, is),
    });
  }
  return CHANGE_GROUPS.flatMap((group) => changes.filter((change) => change.group === group));
}
