import type { CharacterData } from '~/types/character';
import { sampleCharacter } from './sampleCharacter';

const save = (value: string, proficient = false) => ({ proficient, value });

const SKILLS = [
  'athletics',
  'acrobatics',
  'sleightOfHand',
  'stealth',
  'arcana',
  'history',
  'investigation',
  'nature',
  'religion',
  'animalHandling',
  'insight',
  'medicine',
  'perception',
  'survival',
  'deception',
  'intimidation',
  'performance',
  'persuasion',
];

type Spell = CharacterData['spells'][number];

const spell = (name: string, level: number, extra: Partial<Spell> = {}): Spell => ({
  name,
  level: String(level),
  school: 'Transmutation',
  castingTime: '1 action',
  range: '120 feet (30-foot radius)',
  duration: 'Concentration, up to 10 minutes',
  description: `What ${name} does, at some length, so that the text has to wrap on a phone.`,
  components: 'V, S, M (a crystal bead worth at least 1,000 gp)',
  concentration: true,
  ritual: false,
  ...extra,
});

/**
 * The hard case for layout: a level 17 character with a long name, three casting classes, every
 * skill, sorcery points, pact slots and 45 spells.
 */
export const sampleCaster: CharacterData = {
  ...sampleCharacter,
  characterName: 'Bartholomew Thistlewhisper-Moonshadow of the Everglade',
  race: 'Variant Half-Elf (Drow Descent)',
  classes: [
    { name: 'Sorcerer', subclass: 'Clockwork Soul', level: 9, description: 'Order.' },
    { name: 'Warlock', subclass: 'The Great Old One', level: 5, description: 'Whispers.' },
    { name: 'Wizard', subclass: 'School of Transmutation', level: 3, description: 'Books.' },
  ],
  background: 'Investigator of the City Watch',
  armorClass: '18',
  hitPointMaximum: '127',
  currentHitPoints: '104',
  temporaryHitPoints: '5',
  skills: Object.fromEntries(SKILLS.map((k, i) => [k, save(`+${i % 12}`, i % 3 === 0)])),
  savingThrows: {
    strength: save('+0'),
    dexterity: save('+3'),
    constitution: save('+8', true),
    intelligence: save('+2'),
    wisdom: save('+1'),
    charisma: save('+11', true),
  },
  playStyle: 'You control the battlefield from a distance, then finish what is left.',
  features: Array.from({ length: 8 }, (_, i) => ({
    name: `Feature ${i + 1}: Restoration of Incomprehensible Balance`,
    description: 'A description long enough to need more than one line on a small phone screen.',
    category: 'class',
  })),
  attacks: [
    { name: 'Quarterstaff of the Transmuter', atkBonus: '+6', damage: '1d8 + 0 bludgeoning' },
    { name: 'Dagger', atkBonus: '+9', damage: '1d4 + 3 piercing' },
    { name: 'Light Crossbow', atkBonus: '+9', damage: '1d8 + 3 piercing' },
  ],
  cantrips: [
    spell('Eldritch Blast', 0, { damage: '1d10 force', attackType: 'attack' }),
    spell('Toll the Dead', 0, { damage: '1d8 necrotic', attackType: 'save' }),
    spell('Mage Hand', 0),
  ],
  spells: Array.from({ length: 45 }, (_, i) =>
    i % 5 === 0
      ? spell(`Otherworldly Emanation ${i + 1}`, (i % 9) + 1, {
          damage: '8d6 fire',
          attackType: 'save',
        })
      : spell(`Circumstantial Rearrangement ${i + 1}`, (i % 9) + 1),
  ),
  size: 'Medium',
  languages: 'Common, Elvish, Undercommon, Infernal, Primordial, telepathy 30 ft',
  weaponProficiencies: 'Daggers, darts, slings, quarterstaffs, light crossbows, simple weapons',
  toolProficiencies: "Thieves' tools, calligrapher's supplies",
  armorTraining: ['light'],
  attunedItems: ['Bloodwell Vial +1', 'Quarterstaff of the Transmuter', 'Cloak of Displacement'],
  equipment: 'Quarterstaff, dagger, light crossbow, 20 bolts, spellbook, Bloodwell Vial +1',
  spellcastingAbility: 'Charisma',
  spellSaveDC: '19',
  spellAttackBonus: '+11',
  cp: '1250',
  gp: '10480',
};
