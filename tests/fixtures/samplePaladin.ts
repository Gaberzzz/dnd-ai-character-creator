import type { CharacterData } from '~/types/character';
import { sampleCharacter } from './sampleCharacter';

/**
 * A level 5 Paladin with the Alert feat, saved before initiative bonuses were, and one attack of
 * each kind. From specs/008-correct-roll-numbers/quickstart.md.
 */
export const samplePaladin: CharacterData = {
  ...sampleCharacter,
  characterName: 'Sir Roland',
  race: 'Dragonborn',
  classes: [{ name: 'Paladin', subclass: 'Oath of Devotion', level: 5, description: '' }],
  strength: '18',
  strengthMod: '+4',
  dexterity: '10',
  dexterityMod: '+0',
  charisma: '16',
  charismaMod: '+3',
  initiative: '+5',
  hitDice: '5d10',
  proficiencyBonus: '+3',
  features: [{ name: 'Divine Smite', description: 'Radiant damage.', category: 'class' }],
  attacks: [
    { name: 'Longsword', atkBonus: '+7', damage: '1d8 + 4 slashing (+2 while raging)' },
    { name: 'Flame Tongue Longsword', atkBonus: '+7', damage: '1d8 + 4 slashing + 2d6 fire' },
    { name: 'Longbow', atkBonus: '+3', damage: '1d8 piercing' },
    { name: 'Breath Weapon', atkBonus: 'DC 13 DEX', damage: '2d6 lightning' },
    { name: 'Odd Relic', atkBonus: 'special', damage: 'special' },
  ],
  skills: { stealth: { proficient: false, value: '+0' } },
  savingThrows: { charisma: { proficient: true, value: '+6' } },
  spellcastingAbility: 'Charisma',
  spellSaveDC: '14',
  spellAttackBonus: '+6',
};
