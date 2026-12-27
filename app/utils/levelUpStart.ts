import type { CharacterData } from '~/types/character';
import { DEFAULT_MODEL_ID, type ModelId } from '~/utils/models';

/**
 * The request text and model a level-up starts with. It always starts on the default (free)
 * model, whatever was used before, so a level-up only spends credit if the player asks for it.
 */
export function levelUpStart(character: CharacterData): { prompt: string; modelId: ModelId } {
  const classLabel = character.classes?.[0]?.name || character.class || 'your class';
  return { prompt: `Level up 1 level of ${classLabel}`, modelId: DEFAULT_MODEL_ID };
}
