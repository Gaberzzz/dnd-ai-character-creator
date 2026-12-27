import type { ArmorTraining, CharacterData, Feature } from '~/types/character';
import {
  calculateModifier,
  calculateSpellSlots,
  getHitDiceGroups,
  normalizeCharacterData,
} from '~/utils/characterUtils';
import type { PdfFields } from '~/utils/pdfLink';
import { ARMOR_TRAINING, PROFICIENCY_TEXTS } from '~/utils/proficiencies';
import { getSpellAttackType } from '~/utils/spellAttackConfig';

// The field names below are the PDFs' own, odd spaces, typos and jumbled numbers included. The
// numbers follow no order on the page, so each table lists fields by where they are printed.
// tests/pdfTemplates.test.ts checks them against the templates.

type Spell = CharacterData['spells'][number];
type ValueAndCheckbox = [value: string, checkbox: string];

const ABILITY_ABBREVIATIONS = {
  strength: 'STR',
  dexterity: 'DEX',
  constitution: 'CON',
  intelligence: 'INT',
  wisdom: 'WIS',
  charisma: 'CHA',
} as const;
type Ability = keyof typeof ABILITY_ABBREVIATIONS;
const ABILITIES = Object.keys(ABILITY_ABBREVIATIONS) as Ability[];

/** Keeps the link to the PDF short. The server fits text to its box, so this is only a cap. */
const cap = (text: string | undefined, maxLength: number): string => {
  const value = text ?? '';
  if (value.length <= maxLength) return value;
  const cut = value.slice(0, maxLength);
  // Cut between words, unless that would lose most of the text.
  const lastSpace = cut.search(/\s\S*$/);
  return `${(lastSpace > maxLength / 2 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
};

const toInt = (value: string | undefined) => parseInt((value ?? '').replace(/\s/g, '')) || 0;
const signed = (n: number) => (n >= 0 ? `+${n}` : `${n}`);

const classesOf = (character: CharacterData) => normalizeCharacterData(character).classes ?? [];

/** 10 + the whole Perception bonus, the same as on screen. */
const passivePerception = (character: CharacterData): string => {
  const perception = character.skills.perception?.value;
  return String(10 + toInt(perception?.trim() ? perception : character.wisdomMod));
};

const spentHitDice = (character: CharacterData): string =>
  getHitDiceGroups(character)
    .filter((group) => group.remaining < group.total)
    .map((group) => `${group.total - group.remaining}d${group.dieSides}`)
    .join(' + ');

const remainingHitDice = (character: CharacterData): string =>
  getHitDiceGroups(character)
    .map((group) => `${group.remaining}d${group.dieSides}`)
    .join(' + ');

const formatFeatures = (features: Feature[]) =>
  features.map((f) => (f.description ? `${f.name}: ${f.description}` : f.name)).join('\n\n');

const joinParagraphs = (...parts: string[]) => parts.filter((part) => part?.trim()).join('\n\n');

// ============================================
// Spells
// ============================================

/** 0 for cantrips, or null when the level isn't known. */
const spellLevel = (spell: Spell): number | null => {
  const level = parseInt(spell.level);
  if (level >= 0 && level <= 9) return level;
  return /cantrip/i.test(spell.level ?? '') ? 0 : null;
};

/** Every named spell with its level, lowest first and unknown levels last. */
const spellsInOrder = (character: CharacterData): Array<{ spell: Spell; level: number | null }> =>
  [
    ...(character.cantrips ?? []).map((spell) => ({ spell, level: spellLevel(spell) ?? 0 })),
    ...(character.spells ?? []).map((spell) => ({ spell, level: spellLevel(spell) })),
  ]
    .filter(({ spell }) => spell.name?.trim())
    .sort((a, b) => (a.level ?? 10) - (b.level ?? 10));

/** Total and used slots for spell levels 1-9. The sheets have no separate place for Pact Magic. */
const spellSlots = (character: CharacterData): Array<{ total: number; used: number }> => {
  const { slots, warlockSlots } = calculateSpellSlots(character);
  const used = character.usedSpellSlots ?? {};
  return slots.map((total, i) => {
    const pact = warlockSlots?.level === i + 1;
    const allSlots = total + (pact ? warlockSlots.count : 0);
    const allUsed = (used[i + 1] ?? 0) + (pact ? (used.warlock ?? 0) : 0);
    return { total: allSlots, used: Math.min(allUsed, allSlots) };
  });
};

const spellcastingModifier = (character: CharacterData): string => {
  const abbreviation = (character.spellcastingAbility ?? '').trim().slice(0, 3).toUpperCase();
  const ability = ABILITIES.find((a) => ABILITY_ABBREVIATIONS[a] === abbreviation);
  return ability ? signed(calculateModifier(parseInt(character[ability]) || 10)) : '';
};

/** The classes that give spell slots, or every class when spells come from somewhere else. */
const spellcastingClasses = (character: CharacterData): string => {
  const classes = classesOf(character);
  const casters = classes.filter((cls) => {
    const { slots, warlockSlots } = calculateSpellSlots({ ...character, classes: [cls] });
    return !!warlockSlots || slots.some((count) => count > 0);
  });
  const hasSpells = spellsInOrder(character).length > 0;
  return (casters.length === 0 && hasSpells ? classes : casters).map((cls) => cls.name).join(' / ');
};

const shortCastingTime = (text: string | undefined): string =>
  (text ?? '')
    .replace(/,.*$/, '')
    .replace(/^1 (bonus action|action|reaction)\b.*$/i, (_, kind: string) =>
      kind.toLowerCase() === 'bonus action'
        ? 'Bonus'
        : kind[0].toUpperCase() + kind.slice(1).toLowerCase(),
    )
    .replace(/\bminutes?\b/i, 'min')
    .replace(/\bhours?\b/i, 'hr')
    .trim();

const shortRange = (text: string | undefined): string =>
  (text ?? '')
    .replace(/\s*\(.*$/, '')
    .replace(/\b(feet|foot)\b/i, 'ft')
    .trim();

/** "DEX" out of "DEX 15" or a known spell. The saved number may be from an earlier level. */
const saveAbility = (spell: Spell): string =>
  spell.saveDC?.match(/[a-z]{3}/i)?.[0].toUpperCase() ??
  getSpellAttackType(spell.name).saveType ??
  '';

const spellNotes = (spell: Spell): string => {
  const save = saveAbility(spell);
  const duration = (spell.duration ?? '')
    .replace(/^concentration,?\s*(up to\s*)?/i, '')
    .replace(/^instantaneous$/i, '')
    .replace(/\bminutes?\b/i, 'min')
    .replace(/\bhours?\b/i, 'hr');
  return [spell.damage, save && `${save} save`, duration].filter(Boolean).join(', ');
};

const needsMaterial = (spell: Spell) =>
  /(^|[\s,])M\b/.test((spell.components ?? '').replace(/\(.*$/s, ''));

interface AttackRow {
  name: string;
  bonus: string;
  damage: string;
  notes: string;
}

const weaponRows = (character: CharacterData): AttackRow[] =>
  (character.attacks ?? []).map(({ name, atkBonus, damage }) => ({
    name,
    bonus: atkBonus,
    damage,
    notes: '',
  }));

/** Cantrips that deal damage, unless they are already listed as an attack. */
const damageCantripRows = (character: CharacterData): AttackRow[] =>
  (character.cantrips ?? [])
    .filter(
      (spell) =>
        spell.damage &&
        !character.attacks.some((a) => a.name.toLowerCase() === spell.name.toLowerCase()),
    )
    .map((spell) => {
      const save = saveAbility(spell);
      const type = spell.attackType ?? (save ? 'save' : 'attack');
      const range = shortRange(spell.range);
      const bonusByType = {
        attack: character.spellAttackBonus,
        save: character.spellSaveDC ? `DC ${character.spellSaveDC}` : '',
        'auto-hit': 'Auto',
        none: '',
      };
      return {
        name: spell.name,
        bonus: bonusByType[type],
        damage: spell.damage ?? '',
        notes: [type === 'save' && save && `${save} save`, range].filter(Boolean).join(', '),
      };
    });

/** Rows for a list on the sheet. When it is too long, the last row says how many are left out. */
function fitRows<T>(items: T[], rows: number): { shown: T[]; hidden: number } {
  if (items.length <= rows) return { shown: items, hidden: 0 };
  return { shown: items.slice(0, rows - 1), hidden: items.length - rows + 1 };
}

const attunedItems = (character: CharacterData): string[] =>
  (character.attunedItems ?? []).map((name) => name.trim()).filter(Boolean);

const fillProficiencies = (
  data: PdfFields,
  values: CharacterData['skills'],
  fields: Record<string, ValueAndCheckbox>,
) => {
  for (const [key, [valueField, checkbox]] of Object.entries(fields)) {
    data[valueField] = cap(values[key]?.value, 3);
    data[checkbox] = !!values[key]?.proficient;
  }
};

// ============================================
// Original (2014) sheet
// ============================================

export const SAVES_ORIGINAL: Record<string, ValueAndCheckbox> = {
  strength: ['ST Strength', 'Check Box 11'],
  dexterity: ['ST Dexterity', 'Check Box 18'],
  constitution: ['ST Constitution', 'Check Box 19'],
  intelligence: ['ST Intelligence', 'Check Box 20'],
  wisdom: ['ST Wisdom', 'Check Box 21'],
  charisma: ['ST Charisma', 'Check Box 22'],
};

export const SKILLS_ORIGINAL: Record<string, ValueAndCheckbox> = {
  acrobatics: ['Acrobatics', 'Check Box 23'],
  animalHandling: ['Animal', 'Check Box 24'],
  arcana: ['Arcana', 'Check Box 25'],
  athletics: ['Athletics', 'Check Box 26'],
  deception: ['Deception ', 'Check Box 27'],
  history: ['History ', 'Check Box 28'],
  insight: ['Insight', 'Check Box 29'],
  intimidation: ['Intimidation', 'Check Box 30'],
  investigation: ['Investigation ', 'Check Box 31'],
  medicine: ['Medicine', 'Check Box 32'],
  nature: ['Nature', 'Check Box 33'],
  perception: ['Perception ', 'Check Box 34'],
  performance: ['Performance', 'Check Box 35'],
  persuasion: ['Persuasion', 'Check Box 36'],
  religion: ['Religion', 'Check Box 37'],
  sleightOfHand: ['SleightofHand', 'Check Box 38'],
  stealth: ['Stealth ', 'Check Box 39'],
  survival: ['Survival', 'Check Box 40'],
};

const spellFields = (...numbers: Array<number | [from: number, to: number]>) =>
  numbers
    .flatMap((n) =>
      typeof n === 'number' ? [n] : Array.from({ length: n[1] - n[0] + 1 }, (_, i) => n[0] + i),
    )
    .map((n) => `Spells ${n}`);

/** The lines for each spell level (0 is cantrips), from top to bottom. */
export const SPELL_LINES_ORIGINAL: string[][] = [
  spellFields(1014, [1016, 1022]),
  spellFields(1015, [1023, 1033]),
  spellFields(1046, [1034, 1045]),
  spellFields(1048, 1047, [1049, 1059]),
  spellFields(1061, 1060, [1062, 1072]),
  spellFields(1074, 1073, [1075, 1081]),
  spellFields(1083, 1082, [1084, 1090]),
  spellFields(1092, 1091, [1093, 1099]),
  spellFields(10101, 10100, [10102, 10106]),
  spellFields(10108, 10107, 10109, [101010, 101013]),
];

export function mapCharacterToPDF(character: CharacterData): PdfFields {
  const data: PdfFields = {};
  const classes = classesOf(character);

  data.CharacterName = cap(character.characterName, 255);
  data['CharacterName 2'] = data.CharacterName;
  data.PlayerName = cap(character.playerName, 255);
  const classNames = classes
    .map((c) => `${c.name}${c.subclass ? ` (${c.subclass})` : ''} ${c.level}`)
    .join(' / ');
  const totalLevel = classes.reduce((sum, c) => sum + c.level, 0);
  data.ClassLevel = cap(
    classes.length > 1 ? `${classNames} • Level ${totalLevel}` : classNames,
    255,
  );
  data.Background = cap(character.background, 255);
  data['Race '] = cap(character.race, 255);
  data.Alignment = cap(character.alignment, 255);
  data.XP = cap(character.experiencePoints, 100);

  const modifierFields = {
    strength: 'STRmod',
    dexterity: 'DEXmod ',
    constitution: 'CONmod',
    intelligence: 'INTmod',
    wisdom: 'WISmod',
    charisma: 'CHamod',
  };
  for (const ability of ABILITIES) {
    data[ABILITY_ABBREVIATIONS[ability]] = cap(character[ability], 3);
    data[modifierFields[ability]] = cap(character[`${ability}Mod`], 3);
  }
  fillProficiencies(data, character.savingThrows, SAVES_ORIGINAL);
  fillProficiencies(data, character.skills, SKILLS_ORIGINAL);
  data.Passive = passivePerception(character);

  data.AC = cap(character.armorClass, 3);
  data.Initiative = cap(character.initiative, 3);
  data.Speed = cap(character.speed, 50);
  data.HPMax = cap(character.hitPointMaximum, 3);
  data.HPCurrent = cap(character.currentHitPoints, 3);
  data.HPTemp = cap(character.temporaryHitPoints, 3);
  data.HDTotal = cap(character.hitDice, 50);
  data.HD = remainingHitDice(character);
  data.ProfBonus = cap(character.proficiencyBonus, 3);

  // Three attacks have their own rows; the box below lists the rest.
  const attackFields = [
    ['Wpn Name', 'Wpn1 AtkBonus', 'Wpn1 Damage'],
    ['Wpn Name 2', 'Wpn2 AtkBonus ', 'Wpn2 Damage '],
    ['Wpn Name 3', 'Wpn3 AtkBonus  ', 'Wpn3 Damage '],
  ];
  const attacks = [...weaponRows(character), ...damageCantripRows(character)];
  attackFields.forEach(([name, bonus, damage], i) => {
    if (!attacks[i]) return;
    data[name] = cap(attacks[i].name, 100);
    data[bonus] = cap(attacks[i].bonus, 10);
    data[damage] = cap(attacks[i].damage, 50);
  });
  const spells = spellsInOrder(character);
  const unknownLevel = spells.filter((s) => s.level === null).map((s) => s.spell.name);
  data.AttacksSpellcasting = cap(
    [
      ...attacks
        .slice(attackFields.length)
        .map((a) => [`${a.name}:`, a.bonus, a.damage].filter(Boolean).join(' ')),
      ...(unknownLevel.length > 0 ? [`Other spells: ${unknownLevel.join(', ')}`] : []),
    ].join('\n'),
    800,
  );

  data['PersonalityTraits '] = cap(character.personalityTraits, 500);
  data.Ideals = cap(character.ideals, 500);
  data.Bonds = cap(character.bonds, 500);
  data.Flaws = cap(character.flaws, 500);
  data['Features and Traits'] = cap(
    joinParagraphs(formatFeatures(character.features ?? []), character.featuresAndTraits),
    6000,
  );
  data.ProficienciesLang = [
    [
      'Armor',
      ARMOR_TRAINING.filter(({ key }) => character.armorTraining?.includes(key))
        .map(({ label }) => label)
        .join(', '),
    ],
    ...PROFICIENCY_TEXTS.map(({ key, label }) => [label, character[key]]),
  ]
    .filter(([, text]) => text?.trim())
    .map(([label, text]) => `${label}: ${cap(text, 400)}`)
    .join('\n\n');
  // This sheet has no place for attunement.
  const attuned = attunedItems(character);
  data.Equipment = joinParagraphs(
    attuned.length > 0 ? cap(`Attuned: ${attuned.join(', ')}`, 200) : '',
    cap(character.equipment, 1000),
  );
  for (const coin of ['cp', 'sp', 'ep', 'gp', 'pp'] as const) {
    data[coin.toUpperCase()] = cap(character[coin], 10);
  }

  data['Spellcasting Class 2'] = cap(spellcastingClasses(character), 100);
  data['SpellcastingAbility 2'] = cap(character.spellcastingAbility, 12);
  data['SpellSaveDC  2'] = cap(character.spellSaveDC, 3);
  data['SpellAtkBonus 2'] = cap(character.spellAttackBonus, 10);
  spellSlots(character).forEach(({ total, used }, i) => {
    if (total === 0) return;
    data[`SlotsTotal ${19 + i}`] = String(total);
    data[`SlotsRemaining ${19 + i}`] = String(used); // The sheet prints "Slots expended" here.
  });
  SPELL_LINES_ORIGINAL.forEach((lines, level) => {
    const { shown, hidden } = fitRows(
      spells.filter((s) => s.level === level),
      lines.length,
    );
    shown.forEach(({ spell }, i) => (data[lines[i]] = cap(spell.name, 100)));
    if (hidden > 0) data[lines[lines.length - 1]] = `+ ${hidden} more`;
  });

  return data;
}

// ============================================
// 2024 sheet
// ============================================

export const SAVES_2024: Record<string, ValueAndCheckbox> = {
  strength: ['STR SAVE', 'Check Box18'],
  dexterity: ['DEX SAVE', 'Check Box11'],
  constitution: ['CON SAVE', 'Check Box7'],
  intelligence: ['INT SAVE', 'Check Box25'],
  wisdom: ['Text Field71', 'Check Box17'],
  charisma: ['CHA SAVE', 'Check Box6'],
};

export const SKILLS_2024: Record<string, ValueAndCheckbox> = {
  athletics: ['ATHLETICS', 'Check Box19'],
  acrobatics: ['ACROBATICS', 'Check Box8'],
  sleightOfHand: ['SLEIGHT OF HAND', 'Check Box9'],
  stealth: ['STEALTH', 'Check Box10'],
  arcana: ['ARCANA', 'Check Box24'],
  history: ['HISTORY', 'Check Box20'],
  investigation: ['INVESTIGATION', 'Check Box21'],
  nature: ['NATURE', 'Check Box22'],
  religion: ['RELIGION', 'Check Box23'],
  animalHandling: ['ANIMAL HANDLING', 'Check Box15'],
  insight: ['INSIGHT', 'Check Box13'],
  medicine: ['MEDICINE', 'Check Box12'],
  perception: ['PERCEPTION', 'Check Box14'],
  survival: ['SURVIVAL', 'Check Box16'],
  deception: ['DECEPTION', 'Check Box5'],
  intimidation: ['INTIMIDATE', 'Check Box4'],
  performance: ['PERFORMANCE', 'Check Box3'],
  persuasion: ['PERSUASION', 'Check Box2'],
};

/** The "expended" marks for spell levels 1-9, from left to right. */
export const SLOT_MARKS_2024: string[][] = [
  [52, 46, 40, 37],
  [49, 38, 43],
  [47, 44, 41],
  [50, 53, 39],
  [48, 45, 42],
  [51, 54],
  [55, 56],
  [58],
  [57],
].map((level) => level.map((n) => `Check Box${n}`));

/** One table row per spell, from top to bottom. */
export const SPELL_ROWS_2024 = Array.from({ length: 30 }, (_, row) => {
  // After the first two rows, each group of three is numbered from the bottom up.
  const suffix = row === 0 ? '' : row <= 2 ? row - 1 : row + 1 - 2 * ((row - 3) % 3);
  const firstMark = { 0: 0, 7: 85, 8: 82 }[row] ?? 61 + 3 * row;
  return {
    level: `SPELL LEVEL${suffix}`,
    name: `SPELL NAME${suffix}`,
    castingTime: `CASTING TIME${suffix}`,
    range: `RANGE${suffix}`,
    notes: `SPELL NOTES${row === 0 ? '' : row - 1}`,
    concentration: `Check Box${firstMark}`,
    ritual: `Check Box${{ 0: 59, 29: 26 }[row] ?? firstMark + 1}`,
    material: `Check Box${row === 0 ? 60 : firstMark + 2}`,
  };
});

export const ARMOR_TRAINING_2024: Record<ArmorTraining, string> = {
  light: 'Check Box33',
  medium: 'Check Box34',
  heavy: 'Check Box35',
  shields: 'Check Box36',
};

export const ATTUNEMENT_ROWS_2024: ValueAndCheckbox[] = [
  ['ATTUNMENT 1', 'Check Box63'],
  ['ATTUNMENT 2', 'Check Box62'],
  ['ATTUNMENT 3', 'Check Box61'],
];

const WEAPON_ROWS_2024 = 6;

const featureGroup = (feature: Feature): 'species' | 'feat' | 'class' => {
  const category = (feature.category ?? '').toLowerCase();
  if (/rac|species|ancestr|lineage/.test(category)) return 'species';
  // Backgrounds have no box of their own; in the 2024 rules they give a feat.
  if (/feat(?!ure)|background/.test(category)) return 'feat';
  return 'class';
};

export function mapCharacterToPDF2024(character: CharacterData): PdfFields {
  const data: PdfFields = {};
  const classes = classesOf(character);

  data.Name = cap(character.characterName, 255);
  data.Class = cap(classes.map((c) => c.name).join(' / '), 100);
  data.Level = classes.length > 0 ? String(classes.reduce((sum, c) => sum + c.level, 0)) : '';
  data.Subclass = cap(
    classes
      .map((c) => c.subclass)
      .filter(Boolean)
      .join(' / '),
    100,
  );
  data.Background = cap(character.background, 100);
  data.Species = cap(character.race, 100);
  data['XP Points'] = cap(character.experiencePoints, 100);

  for (const ability of ABILITIES) {
    data[`${ABILITY_ABBREVIATIONS[ability]} SCORE`] = cap(character[ability], 3);
    data[`${ABILITY_ABBREVIATIONS[ability]} MOD`] = cap(character[`${ability}Mod`], 3);
  }
  fillProficiencies(data, character.savingThrows, SAVES_2024);
  fillProficiencies(data, character.skills, SKILLS_2024);
  data['PASSIVE PERCEPTION'] = passivePerception(character);

  data['Armor Class'] = cap(character.armorClass, 3);
  data.init = cap(character.initiative, 3);
  data.SPEED = cap(character.speed, 50);
  data.SIZE = cap(character.size, 20);
  data['Max HP'] = cap(character.hitPointMaximum, 3);
  data['Current HP'] = cap(character.currentHitPoints, 3);
  data['Temp HP'] = cap(character.temporaryHitPoints, 3);
  data['Max HD'] = cap(character.hitDice, 50);
  data['Spent HD'] = spentHitDice(character);
  data['PROF BONUS'] = cap(character.proficiencyBonus, 3);

  [...weaponRows(character), ...damageCantripRows(character)]
    .slice(0, WEAPON_ROWS_2024)
    .forEach((attack, i) => {
      data[`NAME - WEAPON ${i + 1}`] = cap(attack.name, 100);
      data[`BONUS/DC - WEAPON ${i + 1}`] = cap(attack.bonus, 10);
      data[`DAMAGE/TYPE - WEAPON ${i + 1}`] = cap(attack.damage, 50);
      data[`NOTES - WEAPON ${i + 1}`] = cap(attack.notes, 50);
    });

  // This sheet has one box for all of these, and none for alignment.
  data.PERSONALITY = [
    ['Traits', character.personalityTraits],
    ['Ideals', character.ideals],
    ['Bonds', character.bonds],
    ['Flaws', character.flaws],
    ['Alignment', character.alignment],
  ]
    .filter(([, text]) => text?.trim())
    .map(([label, text]) => `${label}: ${cap(text, 300)}`)
    .join('\n');

  const features = character.features ?? [];
  const inGroup = (group: ReturnType<typeof featureGroup>) =>
    formatFeatures(features.filter((f) => featureGroup(f) === group));
  data['CLASS FEATURES 1'] = cap(inGroup('class'), 4000);
  data['SPECIES TRAITS'] = cap(inGroup('species'), 2000);
  data.FEATS = cap(joinParagraphs(inGroup('feat'), character.featuresAndTraits), 2000);
  for (const [key, checkbox] of Object.entries(ARMOR_TRAINING_2024)) {
    data[checkbox] = !!character.armorTraining?.includes(key as ArmorTraining);
  }
  data['WEAPON PROF'] = cap(character.weaponProficiencies, 400);
  data['TOOL PROF'] = cap(character.toolProficiencies, 400);
  data.LANGUAGES = cap(character.languages, 400);
  data.EQUIPMENT = cap(character.equipment, 1000);
  const attuned = attunedItems(character);
  ATTUNEMENT_ROWS_2024.forEach(([field, checkbox], i) => {
    // The last row takes any past the usual three.
    const isLast = i === ATTUNEMENT_ROWS_2024.length - 1;
    const names = attuned.slice(i, isLast ? undefined : i + 1);
    data[field] = cap(names.join(', '), 100);
    data[checkbox] = names.length > 0;
  });
  for (const coin of ['cp', 'sp', 'ep', 'gp', 'pp'] as const) {
    data[coin.toUpperCase()] = cap(character[coin], 10);
  }

  data['SPELLCASTING ABILITY'] = cap(character.spellcastingAbility, 12);
  data['SPELLCASTING MOD'] = spellcastingModifier(character);
  data['SPELL SAVE DC'] = cap(character.spellSaveDC, 3);
  data['SPELL ATTACK BONUS'] = cap(character.spellAttackBonus, 10);
  spellSlots(character).forEach(({ total, used }, i) => {
    if (total === 0) return;
    data[`LVL${i + 1} TOTAL`] = String(total);
    SLOT_MARKS_2024[i].slice(0, used).forEach((mark) => (data[mark] = true));
  });

  const { shown, hidden } = fitRows(spellsInOrder(character), SPELL_ROWS_2024.length);
  shown.forEach(({ spell, level }, i) => {
    const row = SPELL_ROWS_2024[i];
    data[row.level] = level === null ? '' : String(level);
    data[row.name] = cap(spell.name, 100);
    data[row.castingTime] = cap(shortCastingTime(spell.castingTime), 20);
    data[row.range] = cap(shortRange(spell.range), 20);
    data[row.notes] = cap(spellNotes(spell), 50);
    data[row.concentration] = !!spell.concentration;
    data[row.ritual] = !!spell.ritual;
    data[row.material] = needsMaterial(spell);
  });
  if (hidden > 0) data[SPELL_ROWS_2024[29].name] = `+ ${hidden} more spells`;

  return data;
}
