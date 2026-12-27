/** Replies recorded once from the dnd5e-api (2014 SRD). Tests use these and never fetch the API. */

export const fireBolt = {
  higher_level: [],
  index: 'fire-bolt',
  name: 'Fire Bolt',
  desc: [
    "You hurl a mote of fire at a creature or object within range. Make a ranged spell attack against the target. On a hit, the target takes 1d10 fire damage. A flammable object hit by this spell ignites if it isn't being worn or carried.",
    "This spell's damage increases by 1d10 when you reach 5th level (2d10), 11th level (3d10), and 17th level (4d10).",
  ],
  range: '120 feet',
  components: ['V', 'S'],
  ritual: false,
  duration: 'Instantaneous',
  concentration: false,
  casting_time: '1 action',
  level: 0,
  attack_type: 'ranged',
  damage: [
    {
      damage_type: {
        index: 'fire',
        name: 'Fire',
        url: '/api/2014/damage-types/fire',
      },
      damage_at_character_level: {
        '1': '1d10',
        '5': '2d10',
        '11': '3d10',
        '17': '4d10',
      },
    },
  ],
  school: {
    index: 'evocation',
    name: 'Evocation',
    url: '/api/2014/magic-schools/evocation',
  },
};

export const fireball = {
  index: 'fireball',
  name: 'Fireball',
  desc: [
    'A bright streak flashes from your pointing finger to a point you choose within range and then blossoms with a low roar into an explosion of flame. Each creature in a 20-foot-radius sphere centered on that point must make a dexterity saving throw. A target takes 8d6 fire damage on a failed save, or half as much damage on a successful one.',
    "The fire spreads around corners. It ignites flammable objects in the area that aren't being worn or carried.",
  ],
  higher_level: [
    'When you cast this spell using a spell slot of 4th level or higher, the damage increases by 1d6 for each slot level above 3rd.',
  ],
  range: '150 feet',
  components: ['V', 'S', 'M'],
  material: 'A tiny ball of bat guano and sulfur.',
  ritual: false,
  duration: 'Instantaneous',
  concentration: false,
  casting_time: '1 action',
  level: 3,
  damage: [
    {
      damage_type: {
        index: 'fire',
        name: 'Fire',
        url: '/api/2014/damage-types/fire',
      },
      damage_at_slot_level: {
        '3': '8d6',
        '4': '9d6',
        '5': '10d6',
        '6': '11d6',
        '7': '12d6',
        '8': '13d6',
        '9': '14d6',
      },
    },
  ],
  dc: {
    dc_type: {
      index: 'dex',
      name: 'DEX',
      url: '/api/2014/ability-scores/dex',
    },
    dc_success: 'half',
  },
  school: {
    index: 'evocation',
    name: 'Evocation',
    url: '/api/2014/magic-schools/evocation',
  },
};

export const huntersMark = {
  index: 'hunters-mark',
  name: "Hunter's Mark",
  desc: [
    'You choose a creature you can see within range and mystically mark it as your quarry. Until the spell ends, you deal an extra 1d6 damage to the target whenever you hit it with a weapon attack, and you have advantage on any Wisdom (Perception) or Wisdom (Survival) check you make to find it. If the target drops to 0 hit points before this spell ends, you can use a bonus action on a subsequent turn of yours to mark a new creature.',
  ],
  higher_level: [
    'When you cast this spell using a spell slot of 3rd or 4th level, you can maintain your concentration on the spell for up to 8 hours. When you use a spell slot of 5th level or higher, you can maintain your concentration on the spell for up to 24 hours.',
  ],
  range: '90 feet',
  components: ['V'],
  ritual: false,
  duration: 'Up to 1 hour',
  concentration: true,
  casting_time: '1 bonus action',
  level: 1,
  school: {
    index: 'divination',
    name: 'Divination',
    url: '/api/2014/magic-schools/divination',
  },
  damage: [],
};

export const spellList = {
  count: 4,
  results: [
    {
      index: 'fire-bolt',
      name: 'Fire Bolt',
      level: 0,
      url: '/api/2014/spells/fire-bolt',
    },
    {
      index: 'fireball',
      name: 'Fireball',
      level: 3,
      url: '/api/2014/spells/fireball',
    },
    {
      index: 'hunters-mark',
      name: "Hunter's Mark",
      level: 1,
      url: '/api/2014/spells/hunters-mark',
    },
    {
      index: 'magic-missile',
      name: 'Magic Missile',
      level: 1,
      url: '/api/2014/spells/magic-missile',
    },
  ],
};
