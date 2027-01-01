/** Replies recorded once from the dnd5e-api (2014 SRD). Tests use these and never fetch the API. */
import type { SrdSpell } from '~/utils/spellLookup.server';

/** The reply also has amounts of healing, which the app reads from the text instead. */
export type RecordedSpell = SrdSpell & {
  heal_at_slot_level?: Record<string, string>;
  dc?: { desc?: string };
};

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

/** More of the same replies, for what spells roll and how they grow. */
export const moreSpells: RecordedSpell[] = [
  {
    index: 'cure-wounds',
    name: 'Cure Wounds',
    desc: [
      'A creature you touch regains a number of hit points equal to 1d8 + your spellcasting ability modifier. This spell has no effect on undead or constructs.',
    ],
    higher_level: [
      'When you cast this spell using a spell slot of 2nd level or higher, the healing increases by 1d8 for each slot level above 1st.',
    ],
    range: 'Touch',
    components: ['V', 'S'],
    ritual: false,
    duration: 'Instantaneous',
    concentration: false,
    casting_time: '1 action',
    level: 1,
    damage: [],
    heal_at_slot_level: {
      '1': '1d8 + MOD',
      '2': '2d8 + MOD',
      '3': '3d8 + MOD',
      '4': '4d8 + MOD',
      '5': '5d8 + MOD',
      '6': '6d8 + MOD',
      '7': '7d8 + MOD',
      '8': '8d8 + MOD',
      '9': '9d8 + MOD',
    },
    school: { name: 'Evocation' },
  },
  {
    index: 'bless',
    name: 'Bless',
    desc: [
      'You bless up to three creatures of your choice within range. Whenever a target makes an attack roll or a saving throw before the spell ends, the target can roll a d4 and add the number rolled to the attack roll or saving throw.',
    ],
    higher_level: [
      'When you cast this spell using a spell slot of 2nd level or higher, you can target one additional creature for each slot level above 1st.',
    ],
    range: '30 feet',
    components: ['V', 'S', 'M'],
    material: 'A sprinkling of holy water.',
    ritual: false,
    duration: 'Up to 1 minute',
    concentration: true,
    casting_time: '1 action',
    level: 1,
    damage: [],
    school: { name: 'Enchantment' },
  },
  {
    index: 'hold-person',
    name: 'Hold Person',
    desc: [
      'Choose a humanoid that you can see within range. The target must succeed on a wisdom saving throw or be paralyzed for the duration. At the end of each of its turns, the target can make another wisdom saving throw. On a success, the spell ends on the target.',
    ],
    higher_level: [
      'When you cast this spell using a spell slot of 3rd level or higher, you can target one additional humanoid for each slot level above 2nd. The humanoids must be within 30 feet of each other when you target them.',
    ],
    range: '60 feet',
    components: ['V', 'S', 'M'],
    material: 'A small, straight piece of iron.',
    ritual: false,
    duration: 'Up to 1 minute',
    concentration: true,
    casting_time: '1 action',
    level: 2,
    damage: [],
    dc: {
      dc_type: { name: 'WIS' },
    },
    school: { name: 'Enchantment' },
  },
  {
    index: 'detect-magic',
    name: 'Detect Magic',
    desc: [
      'For the duration, you sense the presence of magic within 30 feet of you. If you sense magic in this way, you can use your action to see a faint aura around any visible creature or object in the area that bears magic, and you learn its school of magic, if any.',
      'The spell can penetrate most barriers, but it is blocked by 1 foot of stone, 1 inch of common metal, a thin sheet of lead, or 3 feet of wood or dirt.',
    ],
    higher_level: [],
    range: 'Self',
    components: ['V', 'S'],
    ritual: true,
    duration: 'Up to 10 minutes',
    concentration: true,
    casting_time: '1 action',
    level: 1,
    damage: [],
    school: { name: 'Divination' },
  },
  {
    index: 'inflict-wounds',
    name: 'Inflict Wounds',
    desc: [
      'Make a melee spell attack against a creature you can reach. On a hit, the target takes 3d10 necrotic damage.',
    ],
    higher_level: [
      'When you cast this spell using a spell slot of 2nd level or higher, the damage increases by 1d10 for each slot level above 1st.',
    ],
    range: 'Touch',
    components: ['V', 'S'],
    ritual: false,
    duration: 'Instantaneous',
    concentration: false,
    casting_time: '1 action',
    level: 1,
    damage: [
      {
        damage_type: { name: 'Necrotic' },
        damage_at_slot_level: {
          '1': '3d10',
          '2': '4d10',
          '3': '5d10',
          '4': '6d10',
          '5': '7d10',
          '6': '8d10',
          '7': '9d10',
          '8': '10d10',
          '9': '11d10',
        },
      },
    ],
    school: { name: 'Necromancy' },
  },
  {
    index: 'moonbeam',
    name: 'Moonbeam',
    desc: [
      'A silvery beam of pale light shines down in a 5-foot radius, 40-foot-high cylinder centered on a point within range. Until the spell ends, dim light fills the cylinder.',
      "When a creature enters the spell's area for the first time on a turn or starts its turn there, it is engulfed in ghostly flames that cause searing pain, and it must make a constitution saving throw. It takes 2d10 radiant damage on a failed save, or half as much damage on a successful one.",
      "A shapechanger makes its saving throw with disadvantage. If it fails, it also instantly reverts to its original form and can't assume a different form until it leaves the spell's light.",
      'On each of your turns after you cast this spell, you can use an action to move the beam 60 feet in any direction.',
    ],
    higher_level: [
      'When you cast this spell using a spell slot of 3rd level or higher, the damage increases by 1dl0 for each slot level above 2nd.',
    ],
    range: '120 feet',
    components: ['V', 'S', 'M'],
    material: 'Several seeds of any moonseed plant and a piece of opalescent feldspar.',
    ritual: false,
    duration: 'Up to 1 minute',
    concentration: true,
    casting_time: '1 action',
    level: 2,
    damage: [
      {
        damage_type: { name: 'Radiant' },
        damage_at_slot_level: {
          '2': '2d10',
          '3': '3d10',
          '4': '4d10',
          '5': '5d10',
          '6': '6d10',
          '7': '7d10',
          '8': '8d10',
          '9': '9d10',
        },
      },
    ],
    dc: {
      dc_type: { name: 'CON' },
    },
    school: { name: 'Evocation' },
  },
  {
    index: 'cone-of-cold',
    name: 'Cone of Cold',
    desc: [
      'A blast of cold air erupts from your hands. Each creature in a 60-foot cone must make a constitution saving throw. A creature takes 8d8 cold damage on a failed save, or half as much damage on a successful one.',
      'A creature killed by this spell becomes a frozen statue until it thaws.',
    ],
    higher_level: [
      'When you cast this spell using a spell slot of 6th level or higher, the damage increases by 1d8 for each slot level above 5th.',
    ],
    range: 'Self',
    components: ['V', 'S', 'M'],
    material: 'A small crystal or glass cone.',
    ritual: false,
    duration: 'Instantaneous',
    concentration: false,
    casting_time: '1 action',
    level: 5,
    damage: [
      {
        damage_type: { name: 'Cold' },
        damage_at_slot_level: { '5': '8d8', '6': '9d8', '7': '10d8', '8': '11d8', '9': '12d8' },
      },
    ],
    dc: {
      dc_type: { name: 'CON' },
      desc: 'A creature killed by this spell becomes a frozen statue until it thaws.',
    },
    school: { name: 'Evocation' },
  },
  {
    index: 'vampiric-touch',
    name: 'Vampiric Touch',
    desc: [
      'The touch of your shadow-wreathed hand can siphon life force from others to heal your wounds. Make a melee spell attack against a creature within your reach. On a hit, the target takes 3d6 necrotic damage, and you regain hit points equal to half the amount of necrotic damage dealt. Until the spell ends, you can make the attack again on each of your turns as an action.',
    ],
    higher_level: [
      'When you cast this spell using a spell slot of 4th level or higher, the damage increases by 1d6 for each slot level above 3rd.',
    ],
    range: 'Self',
    components: ['V', 'S'],
    ritual: false,
    duration: 'Up to 1 minute',
    concentration: true,
    casting_time: '1 action',
    level: 3,
    damage: [
      {
        damage_type: { name: 'Necrotic' },
        damage_at_slot_level: {
          '3': '3d6',
          '4': '4d6',
          '5': '5d6',
          '6': '6d6',
          '7': '7d6',
          '8': '8d6',
          '9': '9d6',
        },
      },
    ],
    school: { name: 'Necromancy' },
  },
  {
    index: 'spiritual-weapon',
    name: 'Spiritual Weapon',
    desc: [
      'You create a floating, spectral weapon within range that lasts for the duration or until you cast this spell again. When you cast the spell, you can make a melee spell attack against a creature within 5 feet of the weapon. On a hit, the target takes force damage equal to 1d8 + your spellcasting ability modifier.',
      'As a bonus action on your turn, you can move the weapon up to 20 feet and repeat the attack against a creature within 5 feet of it.',
      "The weapon can take whatever form you choose. Clerics of deities who are associated with a particular weapon (as St. Cuthbert is known for his mace and Thor for his hammer) make this spell's effect resemble that weapon.",
    ],
    higher_level: [
      'When you cast this spell using a spell slot of 3rd level or higher, the damage increases by 1d8 for every two slot levels above the 2nd.',
    ],
    range: '60 feet',
    components: ['V', 'S'],
    ritual: false,
    duration: '1 minute',
    concentration: false,
    casting_time: '1 bonus action',
    level: 2,
    damage: [
      {
        damage_type: { name: 'Force' },
        damage_at_slot_level: {
          '2': '1d8 + MOD',
          '3': '1d8 + MOD',
          '4': '2d8 + MOD',
          '5': '2d8 + MOD',
          '6': '3d8 + MOD',
          '7': '3d8 + MOD',
          '8': '4d8 + MOD',
          '9': '4d8 + MOD',
        },
      },
    ],
    school: { name: 'Evocation' },
  },
  {
    index: 'ice-storm',
    name: 'Ice Storm',
    desc: [
      'A hail of rock-hard ice pounds to the ground in a 20-foot-radius, 40-foot-high cylinder centered on a point within range. Each creature in the cylinder must make a dexterity saving throw. A creature takes 2d8 bludgeoning damage and 4d6 cold damage on a failed save, or half as much damage on a successful one.',
      "Hailstones turn the storm's area of effect into difficult terrain until the end of your next turn.",
    ],
    higher_level: [
      'When you cast this spell using a spell slot of 5th level or higher, the bludgeoning damage increases by 1d8 for each slot level above 4th.',
    ],
    range: '300 feet',
    components: ['V', 'S', 'M'],
    material: 'A pinch of dust and a few drops of water.',
    ritual: false,
    duration: 'Instantaneous',
    concentration: false,
    casting_time: '1 action',
    level: 4,
    damage: [
      {
        damage_type: { name: 'Bludgeoning' },
        damage_at_slot_level: {
          '4': '2d8',
          '5': '3d8',
          '6': '4d8',
          '7': '5d8',
          '8': '6d8',
          '9': '7d8',
        },
      },
      {
        damage_type: { name: 'Cold' },
        damage_at_slot_level: {
          '4': '4d6',
          '5': '4d6',
          '6': '4d6',
          '7': '4d6',
          '8': '4d6',
          '9': '4d6',
        },
      },
    ],
    dc: {
      dc_type: { name: 'DEX' },
    },
    school: { name: 'Evocation' },
  },
  {
    index: 'flame-strike',
    name: 'Flame Strike',
    desc: [
      'A vertical column of divine fire roars down from the heavens in a location you specify. Each creature in a 10-foot-radius, 40-foot-high cylinder centered on a point within range must make a dexterity saving throw. A creature takes 4d6 fire damage and 4d6 radiant damage on a failed save, or half as much damage on a successful one.',
    ],
    higher_level: [
      'When you cast this spell using a spell slot of 6th level or higher, the fire damage or the radiant damage (your choice) increases by 1d6 for each slot level above 5th.',
    ],
    range: '60 feet',
    components: ['V', 'S', 'M'],
    material: 'Pinch of sulfur.',
    ritual: false,
    duration: 'Instantaneous',
    concentration: false,
    casting_time: '1 action',
    level: 5,
    damage: [
      {
        damage_type: { name: 'Fire' },
        damage_at_slot_level: {
          '5': '4d6',
          '6': '4d6 OR 5d6',
          '7': '4d6 OR 6d6',
          '8': '4d6 OR 7d6',
          '9': '4d6 OR 8d6',
        },
      },
      {
        damage_type: { name: 'Radiant' },
        damage_at_slot_level: {
          '5': '4d6',
          '6': '4d6 OR 5d6',
          '7': '4d6 OR 6d6',
          '8': '4d6 OR 7d6',
          '9': '4d6 OR 8d6',
        },
      },
    ],
    dc: {
      dc_type: { name: 'DEX' },
    },
    school: { name: 'Evocation' },
  },
  {
    index: 'meteor-swarm',
    name: 'Meteor Swarm',
    desc: [
      'Blazing orbs of fire plummet to the ground at four different points you can see within range. Each creature in a 40-foot-radius sphere centered on each point you choose must make a dexterity saving throw. The sphere spreads around corners. A creature takes 20d6 fire damage and 20d6 bludgeoning damage on a failed save, or half as much damage on a successful one. A creature in the area of more than one fiery burst is affected only once.',
      "The spell damages objects in the area and ignites flammable objects that aren't being worn or carried.",
    ],
    higher_level: [],
    range: '1 mile',
    components: ['V', 'S'],
    ritual: false,
    duration: 'Instantaneous',
    concentration: false,
    casting_time: '1 action',
    level: 9,
    damage: [
      {
        damage_type: { name: 'Fire' },
        damage_at_slot_level: { '9': '20d6' },
      },
      {
        damage_type: { name: 'Bludgeoning' },
        damage_at_slot_level: { '9': '20d6' },
      },
    ],
    dc: {
      dc_type: { name: 'DEX' },
    },
    school: { name: 'Evocation' },
  },
  {
    index: 'magic-missile',
    name: 'Magic Missile',
    desc: [
      'You create three glowing darts of magical force. Each dart hits a creature of your choice that you can see within range. A dart deals 1d4 + 1 force damage to its target. The darts all strike simultaneously, and you can direct them to hit one creature or several.',
    ],
    higher_level: [
      'When you cast this spell using a spell slot of 2nd level or higher, the spell creates one more dart for each slot level above 1st.',
    ],
    range: '120 feet',
    components: ['V', 'S'],
    ritual: false,
    duration: 'Instantaneous',
    concentration: false,
    casting_time: '1 action',
    level: 1,
    damage: [
      {
        damage_type: { name: 'Force' },
        damage_at_slot_level: {
          '1': '3d4 + 3',
          '2': '4d4 + 4',
          '3': '5d4 + 5',
          '4': '6d4 + 6',
          '5': '7d4 + 7',
          '6': '8d4 + 8',
          '7': '9d4 + 9',
          '8': '10d4 + 10',
          '9': '11d4 + 11',
        },
      },
    ],
    school: { name: 'Evocation' },
  },
  {
    index: 'scorching-ray',
    name: 'Scorching Ray',
    desc: [
      'You create three rays of fire and hurl them at targets within range. You can hurl them at one target or several.',
      'Make a ranged spell attack for each ray. On a hit, the target takes 2d6 fire damage.',
    ],
    higher_level: [
      'When you cast this spell using a spell slot of 3rd level or higher, you create one additional ray for each slot level above 2nd.',
    ],
    range: '120 feet',
    components: ['V', 'S'],
    ritual: false,
    duration: 'Instantaneous',
    concentration: false,
    casting_time: '1 action',
    level: 2,
    damage: [
      {
        damage_type: { name: 'Fire' },
        damage_at_slot_level: { '2': '2d6' },
      },
    ],
    school: { name: 'Evocation' },
  },
  {
    index: 'disintegrate',
    name: 'Disintegrate',
    desc: [
      'A thin green ray springs from your pointing finger to a target that you can see within range. The target can be a creature, an object, or a creation of magical force, such as the wall created by wall of force.',
      'A creature targeted by this spell must make a dexterity saving throw. On a failed save, the target takes 10d6 + 40 force damage. If this damage reduces the target to 0 hit points, it is disintegrated.',
      'A disintegrated creature and everything it is wearing and carrying, except magic items, are reduced to a pile of fine gray dust. The creature can be restored to life only by means of a true resurrection or a wish spell.',
      'This spell automatically disintegrates a Large or smaller nonmagical object or a creation of magical force. If the target is a Huge or larger object or creation of force, this spell disintegrates a 10-foot-cube portion of it. A magic item is unaffected by this spell.',
    ],
    higher_level: [
      'When you cast this spell using a spell slot of 7th level or higher, the damage increases by 3d6 for each slot level above 6th.',
    ],
    range: '60 feet',
    components: ['V', 'S', 'M'],
    material: 'A lodestone and a pinch of dust.',
    ritual: false,
    duration: 'Instantaneous',
    concentration: false,
    casting_time: '1 action',
    level: 6,
    damage: [
      {
        damage_type: { name: 'Force' },
        damage_at_slot_level: { '6': '10d6 + 40' },
      },
    ],
    dc: {
      dc_type: { name: 'DEX' },
    },
    school: { name: 'Transmutation' },
  },
  {
    index: 'flame-blade',
    name: 'Flame Blade',
    desc: [
      'You evoke a fiery blade in your free hand. The blade is similar in size and shape to a scimitar, and it lasts for the duration. If you let go of the blade, it disappears, but you can evoke the blade again as a bonus action.',
      'You can use your action to make a melee spell attack with the fiery blade. On a hit, the target takes 3d6 fire damage.',
      'The flaming blade sheds bright light in a 10-foot radius and dim light for an additional 10 feet.',
    ],
    higher_level: [
      'When you cast this spell using a spell slot of 4th level or higher, the damage increases by 1d6 for every two slot levels above 2nd.',
    ],
    range: 'Self',
    components: ['V', 'S', 'M'],
    material: 'Leaf of sumac.',
    ritual: false,
    duration: 'Up to 10 minutes',
    concentration: true,
    casting_time: '1 bonus action',
    level: 2,
    damage: [
      {
        damage_type: { name: 'Fire' },
        damage_at_slot_level: { '2': '3d6', '4': '4d6', '6': '5d6', '8': '6d6' },
      },
    ],
    school: { name: 'Evocation' },
  },
  {
    index: 'shatter',
    name: 'Shatter',
    desc: [
      'A sudden loud ringing noise, painfully intense, erupts from a point of your choice within range. Each creature in a 10-foot-radius sphere centered on that point must make a Constitution saving throw. A creature takes 3d8 thunder damage on a failed save, or half as much damage on a successful one. A creature made of inorganic material such as stone, crystal, or metal has disadvantage on this saving throw.',
      'A non-magical item that is not worn or carried also suffers damage if it is in the area of the spell.',
    ],
    higher_level: [
      'When you cast this spell using a 3 or higher level spell slot, the damage of the spell increases by 1d8 for each level of higher spell slot 2.',
    ],
    range: '60 feet',
    components: ['V', 'S', 'M'],
    material: 'A burst of mica.',
    ritual: false,
    duration: 'Instantaneous',
    concentration: false,
    casting_time: '1 action',
    level: 2,
    damage: [
      {
        damage_type: { name: 'Thunder' },
        damage_at_slot_level: {
          '2': '3d8',
          '3': '4d8',
          '4': '5d8',
          '5': '6d8',
          '6': '7d8',
          '7': '8d8',
          '8': '9d8',
          '9': '10d8',
        },
      },
    ],
    dc: {
      dc_type: { name: 'CON' },
    },
    school: { name: 'Evocation' },
  },
  {
    index: 'heal',
    name: 'Heal',
    desc: [
      'Choose a creature that you can see within range. A surge of positive energy washes through the creature, causing it to regain 70 hit points. This spell also ends blindness, deafness, and any diseases affecting the target. This spell has no effect on constructs or undead.',
    ],
    higher_level: [
      'When you cast this spell using a spell slot of 7th level or higher, the amount of healing increases by 10 for each slot level above 6th.',
    ],
    range: '60 feet',
    components: ['V', 'S'],
    ritual: false,
    duration: 'Instantaneous',
    concentration: false,
    casting_time: '1 action',
    level: 6,
    damage: [],
    heal_at_slot_level: { '6': '70', '7': '80', '8': '90', '9': '100' },
    school: { name: 'Evocation' },
  },
  {
    index: 'mass-heal',
    name: 'Mass Heal',
    desc: [
      'A flood of healing energy flows from you into injured creatures around you. You restore up to 700 hit points, divided as you choose among any number of creatures that you can see within range. Creatures healed by this spell are also cured of all diseases and any effect making them blinded or deafened. This spell has no effect on undead or constructs.',
    ],
    higher_level: [],
    range: '60 feet',
    components: ['V', 'S'],
    ritual: false,
    duration: 'Instantaneous',
    concentration: false,
    casting_time: '1 action',
    level: 9,
    damage: [],
    heal_at_slot_level: { '9': '700' },
    school: { name: 'Conjuration' },
  },
  {
    index: 'regenerate',
    name: 'Regenerate',
    desc: [
      'You touch a creature and stimulate its natural healing ability. The target regains 4d8 + 15 hit points. For the duration of the spell, the target regains 1 hit point at the start of each of its turns (10 hit points each minute).',
      "The target's severed body members (fingers, legs, tails, and so on), if any, are restored after 2 minutes. If you have the severed part and hold it to the stump, the spell instantaneously causes the limb to knit to the stump.",
    ],
    higher_level: [],
    range: 'Touch',
    components: ['V', 'S', 'M'],
    material: 'A prayer wheel and holy water.',
    ritual: false,
    duration: '1 hour',
    concentration: false,
    casting_time: '1 minute',
    level: 7,
    damage: [],
    heal_at_slot_level: { '7': '4d8 + 15' },
    school: { name: 'Transmutation' },
  },
  {
    index: 'aid',
    name: 'Aid',
    desc: [
      "Your spell bolsters your allies with toughness and resolve. Choose up to three creatures within range. Each target's hit point maximum and current hit points increase by 5 for the duration.",
    ],
    higher_level: [
      "When you cast this spell using a spell slot of 3rd level or higher, a target's hit points increase by an additional 5 for each slot level above 2nd.",
    ],
    range: '30 feet',
    components: ['V', 'S', 'M'],
    material: 'A tiny strip of white cloth.',
    ritual: false,
    duration: '8 hours',
    concentration: false,
    casting_time: '1 action',
    level: 2,
    damage: [],
    heal_at_slot_level: {
      '2': '5',
      '3': '10',
      '4': '15',
      '5': '20',
      '6': '25',
      '7': '30',
      '8': '35',
      '9': '40',
    },
    school: { name: 'Abjuration' },
  },
  {
    index: 'false-life',
    name: 'False Life',
    desc: [
      'Bolstering yourself with a necromantic facsimile of life, you gain 1d4 + 4 temporary hit points for the duration.',
    ],
    higher_level: [
      'When you cast this spell using a spell slot of 2nd level or higher, you gain 5 additional temporary hit points for each slot level above 1st.',
    ],
    range: 'Self',
    components: ['V', 'S', 'M'],
    material: 'A small amount of alcohol or distilled spirits.',
    ritual: false,
    duration: '1 hour',
    concentration: false,
    casting_time: '1 action',
    level: 1,
    damage: [],
    heal_at_slot_level: {
      '1': '1d4 + 4',
      '2': '1d4 + 9',
      '3': '1d4 + 14',
      '4': '1d4 + 19',
      '5': '1d4 + 24',
      '6': '1d4 + 29',
      '7': '1d4 + 34',
      '8': '1d4 + 39',
      '9': '1d4 + 44',
    },
    school: { name: 'Necromancy' },
  },
  {
    index: 'wall-of-ice',
    name: 'Wall of Ice',
    desc: [
      'You create a wall of ice on a solid surface within range. You can form it into a hemispherical dome or a sphere with a radius of up to 10 feet, or you can shape a flat surface made up of ten 10-foot-square panels. Each panel must be contiguous with another panel. In any form, the wall is 1 foot thick and lasts for the duration.',
      "If the wall cuts through a creature's space when it appears, the creature within its area is pushed to one side of the wall and must make a dexterity saving throw. On a failed save, the creature takes 10d6 cold damage, or half as much damage on a successful save.",
      'The wall is an object that can be damaged and thus breached. It has AC 12 and 30 hit points per 10-foot section, and it is vulnerable to fire damage. Reducing a 10-foot section of wall to 0 hit points destroys it and leaves behind a sheet of frigid air in the space the wall occupied. A creature moving through the sheet of frigid air for the first time on a turn must make a constitution saving throw. That creature takes 5d6 cold damage on a failed save, or half as much damage on a successful one.',
    ],
    higher_level: [
      'When you cast this spell using a spell slot of 7th level or higher, the damage the wall deals when it appears increases by 2d6, and the damage from passing through the sheet of frigid air increases by 1d6, for each slot level above 6th.',
    ],
    range: '120 feet',
    components: ['V', 'S', 'M'],
    material: 'A small piece of quartz.',
    ritual: false,
    duration: 'Up to 10 minutes',
    concentration: true,
    casting_time: '1 action',
    level: 6,
    damage: [
      {
        damage_type: { name: 'Cold' },
        damage_at_slot_level: { '6': '10d6', '7': '12d6', '8': '14d6', '9': '16d6' },
      },
    ],
    dc: {
      dc_type: { name: 'DEX' },
    },
    school: { name: 'Evocation' },
  },
  {
    index: 'wall-of-thorns',
    name: 'Wall of Thorns',
    desc: [
      'You create a wall of tough, pliable, tangled brush bristling with needle-sharp thorns. The wall appears within range on a solid surface and lasts for the duration. You choose to make the wall up to 60 feet long, 10 feet high, and 5 feet thick or a circle that has a 20-foot diameter and is up to 20 feet high and 5 feet thick. The wall blocks line of sight.',
      'When the wall appears, each creature within its area must make a dexterity saving throw. On a failed save, a creature takes 7d8 piercing damage, or half as much damage on a successful save.',
      'A creature can move through the wall, albeit slowly and painfully. For every 1 foot a creature moves through the wall, it must spend 4 feet of movement. Furthermore, the first time a creature enters the wall on a turn or ends its turn there, the creature must make a dexterity saving throw. It takes 7d8 slashing damage on a failed save, or half as much damage on a successful one.',
    ],
    higher_level: [
      'When you cast this spell using a spell slot of 7th level or higher, both types of damage increase by 1d8 for each slot level above 6th.',
    ],
    range: '120 feet',
    components: ['V', 'S', 'M'],
    material: 'A handful of thorns.',
    ritual: false,
    duration: 'Up to 10 minutes',
    concentration: true,
    casting_time: '1 action',
    level: 6,
    damage: [
      {
        damage_type: { name: 'Piercing' },
        damage_at_slot_level: { '6': '7d8', '7': '8d8', '8': '9d8', '9': '10d8' },
      },
    ],
    dc: {
      dc_type: { name: 'DEX' },
    },
    school: { name: 'Conjuration' },
  },
  {
    index: 'chain-lightning',
    name: 'Chain Lightning',
    desc: [
      'You create a bolt of lightning that arcs toward a target of your choice that you can see within range. Three bolts then leap from that target to as many as three other targets, each of which must be within 30 feet of the first target. A target can be a creature or an object and can be targeted by only one of the bolts.',
      'A target must make a dexterity saving throw. The target takes 10d8 lightning damage on a failed save, or half as much damage on a successful one.',
    ],
    higher_level: [
      'When you cast this spell using a spell slot of 7th level or higher, one additional bolt leaps from the first target to another target for each slot level above 6th.',
    ],
    range: '150 feet',
    components: ['V', 'S', 'M'],
    material: 'A bit of fur; a piece of amber, glass, or a crystal rod; and three silver pins.',
    ritual: false,
    duration: 'Instantaneous',
    concentration: false,
    casting_time: '1 action',
    level: 6,
    damage: [
      {
        damage_type: { name: 'Lightning' },
        damage_at_slot_level: { '6': '10d8' },
      },
    ],
    dc: {
      dc_type: { name: 'DEX' },
    },
    school: { name: 'Evocation' },
  },
  {
    index: 'sacred-flame',
    name: 'Sacred Flame',
    desc: [
      'Flame-like radiance descends on a creature that you can see within range. The target must succeed on a dexterity saving throw or take 1d8 radiant damage. The target gains no benefit from cover for this saving throw.',
      "The spell's damage increases by 1d8 when you reach 5th level (2d8), 11th level (3d8), and 17th level (4d8).",
    ],
    higher_level: [],
    range: '60 feet',
    components: ['V', 'S'],
    ritual: false,
    duration: 'Instantaneous',
    concentration: false,
    casting_time: '1 action',
    level: 0,
    damage: [
      {
        damage_type: { name: 'Radiant' },
        damage_at_character_level: { '1': '1d8', '5': '2d8', '11': '3d8', '17': '4d8' },
      },
    ],
    dc: {
      dc_type: { name: 'DEX' },
    },
    school: { name: 'Evocation' },
  },
  {
    index: 'eldritch-blast',
    name: 'Eldritch Blast',
    desc: [
      'A beam of crackling energy streaks toward a creature within range. Make a ranged spell attack against the target. On a hit, the target takes 1d10 force damage. The spell creates more than one beam when you reach higher levels: two beams at 5th level, three beams at 11th level, and four beams at 17th level. You can direct the beams at the same target or at different ones. Make a separate attack roll for each beam.',
    ],
    higher_level: [],
    range: '120 feet',
    components: ['V', 'S'],
    ritual: false,
    duration: 'Instantaneous',
    concentration: false,
    casting_time: '1 action',
    level: 0,
    damage: [
      {
        damage_type: { name: 'Force' },
        damage_at_character_level: { '1': '1d10', '5': '1d10', '11': '1d10', '17': '1d10' },
      },
    ],
    school: { name: 'Evocation' },
  },
];

/** A recorded spell by name. */
export const recorded = (name: string): RecordedSpell => {
  const found = [fireBolt, fireball, huntersMark, ...moreSpells].find((s) => s.name === name);
  if (!found) throw new Error(`No recorded spell called ${name}`);
  return found;
};
