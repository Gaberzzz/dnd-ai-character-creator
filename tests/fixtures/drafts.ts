/** Model replies from specs/004-faster-character-generation/contracts/ai-replies.md. */

export const rangerDraft = {
  characterName: 'Mira Ashvale',
  playerName: '',
  race: 'Half-Elf',
  raceDescription: 'Graceful and adaptable.',
  classes: [{ name: 'Ranger', subclass: 'Gloom Stalker', level: 5 }],
  classDescription: 'A hunter of the wilds.',
  subclassDescription: 'At home in the dark.',
  background: 'Haunted One',
  alignment: 'Neutral Good',
  experiencePoints: '6500',
  strength: '12',
  dexterity: '17',
  constitution: '14',
  intelligence: '10',
  wisdom: '15',
  charisma: '8',
  armorClass: '15',
  speed: '30 ft',
  hitPointMaximum: '44',
  hitDice: '5d10',
  initiativeBonus: 0,
  skillProficiencies: ['stealth', 'perception', 'survival', 'insight'],
  expertise: [],
  savingThrowProficiencies: ['strength', 'dexterity'],
  personalityTraits: 'Watchful.',
  ideals: 'Protection.',
  bonds: 'My village.',
  flaws: 'Grim.',
  features: [{ name: 'Dread Ambusher', description: 'Strike first.', category: 'class' }],
  size: 'Medium',
  armorTraining: ['light', 'medium', 'shields'],
  weaponProficiencies: 'Simple weapons, martial weapons',
  toolProficiencies: '',
  languages: 'Common, Elvish, Sylvan',
  equipment: 'Longbow, 20 arrows, studded leather, cloak of elvenkind',
  attunedItems: ['Cloak of Elvenkind'],
  attacks: [{ name: 'Longbow', atkBonus: '+6', damage: '1d8 + 3 piercing' }],
  cantrips: [],
  spells: [
    { name: "Hunter's Mark", level: 1 },
    { name: 'Pass without Trace', level: 2 },
  ],
  spellcastingAbility: 'WIS',
  cp: '0',
  sp: '0',
  ep: '0',
  gp: '45',
  pp: '0',
  playStyle:
    "You are a ranged striker who opens fights from hiding. Cast Hunter's Mark on the toughest enemy, then fire your Longbow each turn and move so you are hard to reach. Dread Ambusher makes your first turn your strongest, so act early. Outside combat, scout ahead, track enemies and use Pass without Trace to sneak the whole party past danger.",
};

export const wizardDraft = {
  ...rangerDraft,
  characterName: 'Vex',
  classes: [{ name: 'Wizard', subclass: 'Evocation', level: 5 }],
  intelligence: '17',
  skillProficiencies: ['arcana', 'history'],
  savingThrowProficiencies: ['intelligence', 'wisdom'],
  cantrips: [{ name: 'Fire Bolt', level: 0 }],
  spells: [
    { name: 'Fireball', level: 3 },
    { name: 'Homebrew Spark', level: 1 },
  ],
  spellcastingAbility: 'INT',
  playStyle:
    'You are a blaster who stays behind the front line. Open with Fireball when enemies are grouped, then use Fire Bolt each turn. Outside combat, use your knowledge of arcana and history.',
};

/** Rogue 2 → 3 on the sample character (a Ranger 3), as a change set. */
export const levelUpChange = {
  type: 'levelUp',
  set: {
    classes: [
      { name: 'Ranger', subclass: 'Hunter', level: 3 },
      { name: 'Rogue', subclass: '', level: 1 },
    ],
    hitPointMaximum: '36',
    hitDice: '3d10 + 1d8',
  },
  add: {
    features: [{ name: 'Sneak Attack', description: '1d6 extra damage.', category: 'class' }],
    skillProficiencies: ['acrobatics'],
    expertise: ['stealth'],
  },
  remove: {},
  playStyle:
    'You are a mobile archer. Shoot from hiding each turn so Sneak Attack adds its damage. Outside combat, scout ahead and move quietly.',
};

export const clarification = {
  type: 'clarification',
  question: 'Choose your Roguish Archetype',
  options: ['Thief', 'Assassin', 'Arcane Trickster', 'Swashbuckler'],
  context: 'Rogue 3 grants a subclass.',
};
