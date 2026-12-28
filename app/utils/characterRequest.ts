// The browser's side of /api/character, shared by new characters and level-ups.
import type { CharacterData, Feature } from '~/types/character';
import type { QuestionKind } from '~/utils/levelUpRules';
import { getSpellAttackType, hasVariableDamage } from '~/utils/spellAttackConfig';

type Spell = CharacterData['spells'][number];

/** The parsed reply: a character, or a level-up question. Fields are unchecked. */
export type AiReply = Partial<CharacterData> & {
  type?: string;
  kind?: QuestionKind;
  question?: string;
  options?: unknown;
  context?: string;
};

function withAttackType<T extends Pick<Spell, 'name' | 'attackType' | 'altDamage'>>(spell: T): T {
  const spellConfig = getSpellAttackType(spell.name);
  return {
    ...spell,
    attackType: spellConfig.attackType,
    altDamage: hasVariableDamage(spell.name)
      ? spellConfig.variableDamage
        ? `1d${spellConfig.variableDamage[1]?.diceSides}`
        : undefined
      : undefined,
  };
}

/** Fills in how each cantrip and spell attacks. Spells that `known` already has stay as they are. */
export function fillAttackTypes<T extends Partial<CharacterData>>(
  character: T,
  known?: CharacterData,
): T {
  const names = new Set(
    [...(known?.cantrips ?? []), ...(known?.spells ?? [])].map((s) => s.name.toLowerCase()),
  );
  const fill = (spells: Spell[]) =>
    spells.map((s) => (names.has(s.name.toLowerCase()) ? s : withAttackType(s)));
  return {
    ...character,
    ...(Array.isArray(character.cantrips) ? { cantrips: fill(character.cantrips) } : {}),
    ...(Array.isArray(character.spells) ? { spells: fill(character.spells) } : {}),
  };
}

/** Converts old featuresAndTraits text into structured features. */
export function convertLegacyFeatures(characterJson: AiReply): void {
  if (!characterJson.features || characterJson.features.length === 0) {
    characterJson.features = [];
    if (characterJson.featuresAndTraits && characterJson.featuresAndTraits.trim()) {
      const featureTexts = characterJson.featuresAndTraits
        .split(/\n|;|\|(?=[A-Z])/)
        .filter((f: string) => f.trim().length > 0);

      const features: Feature[] = [];
      featureTexts.forEach((text: string) => {
        const trimmed = text.trim();
        if (trimmed) {
          features.push({
            name: trimmed.substring(
              0,
              Math.min(50, trimmed.indexOf(':') > 0 ? trimmed.indexOf(':') : trimmed.length),
            ),
            description: trimmed,
            category: 'custom',
          });
        }
      });
      characterJson.features = features;
    }
  }
}

function parseApiResponse(content: string): AiReply {
  const jsonMatch = content?.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error('No valid JSON found in response');
  }
  try {
    return JSON.parse(jsonMatch[0]);
  } catch {
    throw new Error('Invalid JSON in response');
  }
}

/** Posts the form and returns the parsed reply. Throws an error the player can read. */
export async function requestCharacter(formData: FormData, signal: AbortSignal): Promise<AiReply> {
  const response = await fetch('/api/character', { method: 'POST', body: formData, signal });

  if (!response.ok) {
    let details = '';
    try {
      const errBody = await response.json();
      details = errBody.details ?? errBody.error ?? JSON.stringify(errBody);
    } catch {
      details = await response.text().catch(() => String(response.status));
    }
    throw new Error(`API request failed: ${response.status}. ${details}`);
  }

  const data = await response.json();
  return parseApiResponse(data.choices[0].message.content);
}
