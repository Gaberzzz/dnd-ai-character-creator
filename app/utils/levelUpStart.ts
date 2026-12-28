import type { CharacterData } from '~/types/character';
import { editionOf } from '~/utils/characterUtils';
import { classesOf, type LevelUpChoices } from '~/utils/levelUpRules';
import { DEFAULT_MODEL_ID, type ModelId } from '~/utils/models';

/**
 * The choices and model a level-up starts with. It always starts on the default (free) model,
 * whatever was used before, so a level-up only spends credit if the player asks for it.
 */
export function levelUpStart(character: CharacterData): {
  choices: LevelUpChoices;
  modelId: ModelId;
} {
  return {
    choices: {
      edition: editionOf(character),
      // With several classes, the player has to say which one.
      target: classesOf(character).length === 1 ? { index: 0 } : null,
      hitDice: {},
      requirementsWaived: false,
      hp: { method: 'average' },
      hpBonus: null,
      advancement: null,
      houseRules: false,
      dmBonus: null,
      fixes: {},
      notes: '',
    },
    modelId: DEFAULT_MODEL_ID,
  };
}
