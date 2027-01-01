import type { CharacterData, CharacterChangeHandler } from '~/types/character';
import { abilityToSkills } from '~/utils/characterUtils';
import {
  card,
  headingText,
  subHeadingText,
  labelText,
  bodyText,
  inputAccent,
  checkboxAccent,
  divider,
} from '~/utils/theme';
import RollRow, { ProficientRow } from './RollRow';

export interface AbilityDef {
  name: string;
  key: 'strength' | 'dexterity' | 'constitution' | 'intelligence' | 'wisdom' | 'charisma';
  savingThrowKey: string;
}

interface AbilityCardsPanelProps {
  abilities: AbilityDef[];
  character: CharacterData;
  isEditing: boolean;
  abilityModifiers: {
    strength: number;
    dexterity: number;
    constitution: number;
    intelligence: number;
    wisdom: number;
    charisma: number;
  };
  handleCharacterChange: CharacterChangeHandler;
  handleRollAbilityCheck: (abilityName: string, modifier: string) => void;
  handleSkillChange: (skillName: string, proficient: boolean) => void;
  handleSkillBonusChange: (skillName: string, bonus: number) => void;
  handleRollSkillCheck: (skillName: string, modifier: string) => void;
  handleSavingThrowChange: (name: string, proficient: boolean) => void;
  handleSavingThrowBonusChange: (name: string, bonus: number) => void;
  handleRollSavingThrow: (throwName: string, modifier: string) => void;
}

/** While editing: the checkbox and its name, all of which can be tapped. */
const rowLabel = 'flex-1 min-w-0 flex items-center gap-2 any-pointer-coarse:min-h-11';

function formatSkillName(skillKey: string): string {
  return skillKey.replace(/([A-Z])/g, ' $1').trim();
}

export default function AbilityCardsPanel({
  abilities,
  character,
  isEditing,
  abilityModifiers,
  handleCharacterChange,
  handleRollAbilityCheck,
  handleSkillChange,
  handleSkillBonusChange,
  handleRollSkillCheck,
  handleSavingThrowChange,
  handleSavingThrowBonusChange,
  handleRollSavingThrow,
}: AbilityCardsPanelProps) {
  return (
    <div className="space-y-3">
      {abilities.map((ability) => {
        const mod = abilityModifiers[ability.key];
        const score = character[ability.key];
        const modStr = mod >= 0 ? `+${mod}` : `${mod}`;
        const savingThrow = character.savingThrows?.[ability.savingThrowKey];
        const skills = abilityToSkills[ability.name] ?? [];

        return (
          <div key={ability.name} className={card}>
            {isEditing ? (
              <>
                <div className="flex items-center justify-between mb-2">
                  <span className={`text-xs font-bold uppercase ${headingText}`}>
                    {ability.name}
                  </span>
                  <input
                    type="number"
                    inputMode="numeric"
                    aria-label={`${ability.name} score`}
                    value={score}
                    onChange={(e) => handleCharacterChange(ability.key, e.target.value)}
                    className={`w-14 text-center text-sm font-bold ${inputAccent}`}
                  />
                </div>
                <div className={`mb-2 text-2xl font-bold ${subHeadingText}`}>{modStr}</div>
              </>
            ) : (
              <RollRow
                label={`Roll ${ability.name} Check, ${modStr}`}
                onRoll={() => handleRollAbilityCheck(ability.name, modStr)}
                className="w-full mb-2"
              >
                <span className="flex-1 min-w-0">
                  <span className={`block text-xs font-bold uppercase ${headingText}`}>
                    {ability.name}
                  </span>
                  <span className={`block text-2xl font-bold ${subHeadingText}`}>{modStr}</span>
                </span>
                <span className={`text-sm ${labelText}`}>{score}</span>
              </RollRow>
            )}

            {/* Divider */}
            <div className={`border-t ${divider} mb-2`} />

            {/* Saving Throw. Phones show all of them together, in SavingThrowsCard. */}
            {savingThrow && !isEditing && (
              <ProficientRow
                label={`Roll ${ability.name} Save`}
                name="Saving Throw"
                value={savingThrow.value}
                proficient={savingThrow.proficient}
                onRoll={() => handleRollSavingThrow(ability.savingThrowKey, savingThrow.value)}
                className="mb-1 max-sm:hidden"
              />
            )}
            {savingThrow && isEditing && (
              <div className="flex items-center gap-2 group mb-1">
                <label className={rowLabel}>
                  <input
                    type="checkbox"
                    checked={savingThrow.proficient}
                    onChange={(e) =>
                      handleSavingThrowChange(ability.savingThrowKey, e.target.checked)
                    }
                    className={checkboxAccent}
                  />
                  <span className={`text-xs flex-1 min-w-0 break-words font-medium ${bodyText}`}>
                    Saving Throw
                  </span>
                </label>
                <div className="flex items-center gap-1">
                  <span
                    className={`text-xs font-bold group-hover:text-orange-200 transition-colors ${subHeadingText}`}
                  >
                    {savingThrow.value}
                  </span>
                  <input
                    type="number"
                    value={savingThrow.bonus ?? 0}
                    onChange={(e) =>
                      handleSavingThrowBonusChange(
                        ability.savingThrowKey,
                        parseInt(e.target.value) || 0,
                      )
                    }
                    className={`w-14 text-center text-xs ${inputAccent}`}
                    title="Manual bonus/penalty"
                    aria-label={`${ability.name} save bonus or penalty`}
                  />
                </div>
              </div>
            )}

            {/* Skills */}
            {skills.map((skillKey) => {
              const skillData = character.skills?.[skillKey];
              if (!skillData) return null;
              const displayName = formatSkillName(skillKey);
              if (!isEditing) {
                return (
                  <ProficientRow
                    key={skillKey}
                    label={`Roll ${displayName} Check`}
                    name={displayName}
                    value={skillData.value}
                    proficient={skillData.proficient}
                    onRoll={() => handleRollSkillCheck(displayName, skillData.value)}
                    className="mb-1"
                  />
                );
              }
              return (
                <div key={skillKey} className="flex items-center gap-2 group">
                  <label className={rowLabel}>
                    <input
                      type="checkbox"
                      checked={skillData.proficient}
                      onChange={(e) => handleSkillChange(skillKey, e.target.checked)}
                      className={checkboxAccent}
                    />
                    <span className={`text-xs flex-1 min-w-0 break-words ${bodyText}`}>
                      {displayName}
                    </span>
                  </label>
                  <div className="flex items-center gap-1">
                    <span
                      className={`text-xs font-bold group-hover:text-orange-200 transition-colors ${subHeadingText}`}
                    >
                      {skillData.value}
                    </span>
                    <input
                      type="number"
                      value={skillData.bonus ?? 0}
                      onChange={(e) =>
                        handleSkillBonusChange(skillKey, parseInt(e.target.value) || 0)
                      }
                      className={`w-14 text-center text-xs ${inputAccent}`}
                      title="Manual bonus/penalty"
                      aria-label={`${displayName} bonus or penalty`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
