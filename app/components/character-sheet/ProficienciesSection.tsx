import type { CharacterData, CharacterChangeHandler } from '~/types/character';
import { ARMOR_TRAINING, PROFICIENCY_TEXTS } from '~/utils/proficiencies';
import { bodyText, cardAlt, headingText, inputBase, labelText } from '~/utils/theme';

interface ProficienciesSectionProps {
  character: CharacterData;
  isEditing: boolean;
  handleCharacterChange: CharacterChangeHandler;
}

/** Armor, weapon and tool proficiencies, and languages. Older characters have none recorded. */
export default function ProficienciesSection({
  character,
  isEditing,
  handleCharacterChange,
}: ProficienciesSectionProps) {
  const armor = character.armorTraining ?? [];
  const rows = [
    {
      label: 'Armor',
      text: ARMOR_TRAINING.filter(({ key }) => armor.includes(key))
        .map(({ label }) => label)
        .join(', '),
    },
    ...PROFICIENCY_TEXTS.map(({ key, label }) => ({ label, text: character[key]?.trim() ?? '' })),
  ].filter(({ text }) => text);

  return (
    <div className="space-y-3">
      <h3 className={`text-lg font-bold ${headingText}`}>Proficiencies & Languages</h3>
      <div className={`${cardAlt} space-y-3 text-sm`}>
        {isEditing ? (
          <>
            <fieldset>
              <legend className={`font-medium mb-1 ${labelText}`}>Armor</legend>
              <div className="flex flex-wrap gap-x-4">
                {ARMOR_TRAINING.map(({ key, label }) => (
                  <label
                    key={key}
                    className={`flex items-center gap-2 any-pointer-coarse:min-h-11 any-pointer-coarse:min-w-11 ${bodyText}`}
                  >
                    <input
                      type="checkbox"
                      checked={armor.includes(key)}
                      onChange={(e) =>
                        handleCharacterChange(
                          'armorTraining',
                          e.target.checked ? [...armor, key] : armor.filter((k) => k !== key),
                        )
                      }
                      className="accent-orange-500"
                    />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>
            {PROFICIENCY_TEXTS.map(({ key, label }) => (
              <div key={key}>
                <div className={`font-medium mb-1 ${labelText}`}>{label}</div>
                <textarea
                  aria-label={label}
                  value={character[key] ?? ''}
                  onChange={(e) => handleCharacterChange(key, e.target.value)}
                  className={`w-full ${inputBase}`}
                />
              </div>
            ))}
          </>
        ) : rows.length > 0 ? (
          rows.map(({ label, text }) => (
            <div key={label}>
              <div className={`font-medium ${labelText}`}>{label}</div>
              <div className={`break-words ${bodyText}`}>{text}</div>
            </div>
          ))
        ) : (
          <p className={labelText}>None recorded. Choose Edit to add them.</p>
        )}
      </div>
    </div>
  );
}
