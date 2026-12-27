import type { ArmorTraining, CharacterData } from '~/types/character';

export const ARMOR_TRAINING: ReadonlyArray<{ key: ArmorTraining; label: string }> = [
  { key: 'light', label: 'Light' },
  { key: 'medium', label: 'Medium' },
  { key: 'heavy', label: 'Heavy' },
  { key: 'shields', label: 'Shields' },
];

export const PROFICIENCY_TEXTS = [
  { key: 'weaponProficiencies', label: 'Weapons' },
  { key: 'toolProficiencies', label: 'Tools' },
  { key: 'languages', label: 'Languages' },
] as const;

type ProficiencyFields = Pick<
  CharacterData,
  | 'size'
  | 'languages'
  | 'weaponProficiencies'
  | 'toolProficiencies'
  | 'armorTraining'
  | 'attunedItems'
>;

const TEXT_KEYS = ['size', 'languages', 'weaponProficiencies', 'toolProficiencies'] as const;

/** The items of a list, or of a comma-separated text. Null when it is neither. */
const toItems = (value: unknown): string[] | null => {
  if (typeof value === 'string') value = value.split(',');
  if (!Array.isArray(value)) return null;
  return value
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim())
    .filter(Boolean);
};

/** Accepts "Light armor", "Shield" and "All armor" as well as the four keys. */
const toArmorTraining = (items: string[]): ArmorTraining[] => {
  const text = items.join(',').toLowerCase();
  const allArmor = /\ball armou?r/.test(text);
  return ARMOR_TRAINING.map(({ key }) => key).filter((key) =>
    key === 'shields'
      ? /\bshields?\b/.test(text)
      : allArmor || new RegExp(`\\b${key}\\b`).test(text),
  );
};

/**
 * Reads the proficiency fields out of a model's reply, a file or storage. Only the fields with a
 * usable value come back, so an absent one still means "not recorded".
 */
export function readProficiencies(input: Record<string, unknown>): ProficiencyFields {
  const fields: ProficiencyFields = {};
  for (const key of TEXT_KEYS) {
    const value = input[key];
    const text = typeof value === 'string' ? value : toItems(value)?.join(', ');
    if (text?.trim()) fields[key] = text.trim();
  }
  const armor = toItems(input.armorTraining);
  // Text that names no armor is a mistake, unlike an empty list.
  if (armor && (armor.length === 0 || toArmorTraining(armor).length > 0)) {
    fields.armorTraining = toArmorTraining(armor);
  }
  const attuned = toItems(input.attunedItems);
  if (attuned) fields.attunedItems = attuned;
  return fields;
}

/** The input without its proficiency fields, for replacing them with checked ones. */
export function withoutProficiencies(input: Record<string, unknown>): Record<string, unknown> {
  const rest = { ...input };
  for (const key of [...TEXT_KEYS, 'armorTraining', 'attunedItems']) delete rest[key];
  return rest;
}
