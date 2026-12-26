import type { CharacterData } from '~/types/character';

/** A complete level 3 ranger in the current (multiclass-ready) shape. */
export const sampleCharacter: CharacterData = {
  characterName: 'Smoke Test',
  playerName: 'Tester',
  race: 'Elf',
  raceDescription: '',
  classes: [{ name: 'Ranger', subclass: 'Hunter', level: 3, description: '' }],
  background: 'Outlander',
  alignment: 'Neutral Good',
  experiencePoints: '900',
  strength: '12',
  strengthMod: '+1',
  dexterity: '16',
  dexterityMod: '+3',
  constitution: '14',
  constitutionMod: '+2',
  intelligence: '10',
  intelligenceMod: '+0',
  wisdom: '15',
  wisdomMod: '+2',
  charisma: '8',
  charismaMod: '-1',
  armorClass: '15',
  initiative: '+3',
  speed: '30',
  hitPointMaximum: '28',
  currentHitPoints: '28',
  temporaryHitPoints: '0',
  hitDice: '3d10',
  proficiencyBonus: '+2',
  personalityTraits: 'Quiet.',
  ideals: 'Freedom.',
  bonds: 'The forest.',
  flaws: 'Distrustful.',
  features: [{ name: 'Favored Enemy', description: 'Beasts.', category: 'class' }],
  featuresAndTraits: '',
  equipment: 'Longbow, 20 arrows',
  attacks: [{ name: 'Longbow', atkBonus: '+5', damage: '1d8 + 3 piercing' }],
  skills: { stealth: { proficient: true, value: '+5' } },
  savingThrows: {
    strength: { proficient: true, value: '+3' },
    dexterity: { proficient: true, value: '+5' },
  },
  cantrips: [],
  spells: [],
  spellcastingAbility: 'Wisdom',
  spellSaveDC: '12',
  spellAttackBonus: '+4',
  cp: '0',
  sp: '0',
  ep: '0',
  gp: '10',
  pp: '0',
};

/** The sample character with no `classes` array, as older versions of the app saved it. */
export function withoutClasses(): CharacterData {
  const copy = structuredClone(sampleCharacter);
  delete copy.classes;
  return copy;
}
