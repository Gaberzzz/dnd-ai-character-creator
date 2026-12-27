import { ChevronDown, X, Dice5 } from 'lucide-react';
import SpellEntry from '~/components/SpellEntry';
import SpellEditForm from '~/components/character-sheet/SpellEditForm';
import PlayStyleSection from '~/components/character-sheet/PlayStyleSection';
import type { CharacterData, CharacterChangeHandler } from '~/types/character';
import type { BonusDamageFeature } from '~/utils/bonusDamageFeatures';
import {
  getSpellAttackType,
  hasVariableDamage,
  detectHealingSpell,
  getHealingSpell,
  extractHealingFormulaFromDescription,
} from '~/utils/spellAttackConfig';
import {
  cardBgAlt,
  cardBorder,
  headingText,
  subHeadingText,
  labelText,
  bodyText,
  inputBase,
  inputAccent,
  btnSmall,
  btnDice,
  touchTarget,
  divider,
} from '~/utils/theme';

interface ActionsTabProps {
  character: CharacterData;
  isEditing: boolean;
  bonusDamageFeatures: BonusDamageFeature[];
  openSmitePicker: string | null;
  setOpenSmitePicker: (key: string | null) => void;
  handleCharacterChange: CharacterChangeHandler;
  handleAttackChange: (index: number, key: 'name' | 'atkBonus' | 'damage', value: string) => void;
  handleAddAttack: () => void;
  handleDeleteAttack: (index: number) => void;
  handleAddCantrip: () => void;
  handleDeleteCantrip: (index: number) => void;
  handleRollAttack: (weaponName: string, bonus: string) => void;
  handleRollDamage: (weaponName: string, damageFormula: string, diceSides?: number) => void;
  handleRollHealing: (spellName: string, healingFormula: string, applyModifier: boolean) => void;
  handleRollBonusDamage: (featureName: string, dice: string) => void;
}

export default function ActionsTab({
  character,
  isEditing,
  bonusDamageFeatures,
  openSmitePicker,
  setOpenSmitePicker,
  handleCharacterChange,
  handleAttackChange,
  handleAddAttack,
  handleDeleteAttack,
  handleAddCantrip,
  handleDeleteCantrip,
  handleRollAttack,
  handleRollDamage,
  handleRollHealing,
  handleRollBonusDamage,
}: ActionsTabProps) {
  const conditions = bonusDamageFeatures.filter((feature) => feature.condition);

  return (
    <div className="space-y-6">
      <PlayStyleSection
        playStyle={character.playStyle}
        isEditing={isEditing}
        onChange={(value) => handleCharacterChange('playStyle', value)}
      />

      {/* Weapons & Attacks */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h3 className={`text-lg font-bold ${headingText}`}>Weapons & Attacks</h3>
          {isEditing && (
            <button onClick={handleAddAttack} className={btnSmall}>
              + Add Weapon
            </button>
          )}
        </div>
        {character.attacks.length > 0 ? (
          <div className="space-y-3">
            {character.attacks.map((attack, idx) => (
              <div key={idx} className={`${cardBgAlt} ${cardBorder} rounded-lg p-3 sm:p-4`}>
                <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 mb-2">
                  {isEditing ? (
                    <input
                      type="text"
                      aria-label={`Name of weapon ${idx + 1}`}
                      value={attack.name}
                      onChange={(e) => handleAttackChange(idx, 'name', e.target.value)}
                      className={`flex-1 min-w-40 font-bold ${inputAccent}`}
                    />
                  ) : (
                    <span className={`min-w-0 break-words font-bold ${subHeadingText}`}>
                      {attack.name}
                    </span>
                  )}
                  {isEditing ? (
                    <>
                      <input
                        type="text"
                        aria-label={`${attack.name} attack bonus`}
                        value={attack.atkBonus}
                        onChange={(e) => handleAttackChange(idx, 'atkBonus', e.target.value)}
                        className={`w-20 text-sm font-medium ${inputAccent}`}
                      />
                      <button
                        onClick={() => handleDeleteAttack(idx)}
                        className={`inline-flex items-center justify-center p-1 text-red-400 hover:text-red-300 ${touchTarget}`}
                        title="Delete weapon"
                        aria-label={`Delete ${attack.name}`}
                      >
                        <X size={16} />
                      </button>
                    </>
                  ) : (
                    <div className="flex items-center gap-1 group">
                      <span
                        className={`text-sm font-medium group-hover:text-orange-200 transition-colors ${subHeadingText}`}
                      >
                        {attack.atkBonus} to hit
                      </span>
                      <button
                        onClick={() => handleRollAttack(attack.name, attack.atkBonus)}
                        className={btnDice}
                        title={`Roll ${attack.name} Attack`}
                        aria-label={`Roll ${attack.name} Attack`}
                      >
                        <Dice5 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
                {isEditing ? (
                  <input
                    type="text"
                    aria-label={`${attack.name} damage`}
                    value={attack.damage}
                    onChange={(e) => handleAttackChange(idx, 'damage', e.target.value)}
                    className={`w-full text-sm ${inputBase}`}
                  />
                ) : (
                  <div className="flex items-center gap-1 group">
                    <div className={`text-sm flex-1 min-w-0 break-words ${bodyText}`}>
                      {attack.damage}
                    </div>
                    <button
                      onClick={() => handleRollDamage(attack.name, attack.damage)}
                      className={btnDice}
                      title={`Roll ${attack.name} Damage`}
                      aria-label={`Roll ${attack.name} Damage`}
                    >
                      <Dice5 className="w-4 h-4" />
                    </button>
                  </div>
                )}
                {/* Bonus Damage Feature Buttons */}
                {!isEditing && bonusDamageFeatures.length > 0 && (
                  <div className={`flex flex-wrap gap-1.5 mt-2 pt-2 border-t ${divider}`}>
                    {bonusDamageFeatures.map((feature, fIdx) => {
                      const pickerKey = `${feature.name}-${idx}`;
                      const isPickerOpen = openSmitePicker === pickerKey;
                      if (feature.options) {
                        return (
                          <div key={fIdx} className="relative">
                            <button
                              onClick={() => setOpenSmitePicker(isPickerOpen ? null : pickerKey)}
                              className={`px-2 py-1 text-xs bg-orange-700 hover:bg-orange-600 text-white rounded transition-colors flex items-center gap-1 ${touchTarget}`}
                              title={feature.condition}
                            >
                              <span>{feature.label}</span>
                              <ChevronDown
                                className={`w-3 h-3 transition-transform ${isPickerOpen ? 'rotate-180' : ''}`}
                              />
                            </button>
                            {isPickerOpen && (
                              <div
                                className={`max-sm:static absolute left-0 top-full mt-1 ${cardBgAlt} border border-orange-500 rounded-lg shadow-lg z-10 min-w-[160px]`}
                              >
                                {feature.options.map((opt, oIdx) => (
                                  <button
                                    key={oIdx}
                                    onClick={() => handleRollBonusDamage(feature.name, opt.dice)}
                                    className={`w-full text-left px-3 py-1.5 text-xs hover:bg-gray-600 ${bodyText} hover:text-orange-300 transition-colors first:rounded-t-lg last:rounded-b-lg any-pointer-coarse:min-h-11 flex items-center justify-between gap-2`}
                                  >
                                    <span>{opt.label}</span>
                                    <Dice5 className={`w-3 h-3 ${headingText}`} />
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      }
                      return (
                        <button
                          key={fIdx}
                          onClick={() => handleRollBonusDamage(feature.name, feature.dice!)}
                          className={`px-2 py-1 text-xs text-white rounded transition-colors flex items-center gap-1 ${touchTarget} ${feature.critOnly ? 'bg-red-800 hover:bg-red-700' : 'bg-orange-700 hover:bg-orange-600'}`}
                          title={feature.condition}
                        >
                          <span>{feature.label}</span>
                          <Dice5 className="w-3 h-3" />
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <p className="text-gray-500 text-sm italic">No weapons listed</p>
        )}
        {/* The buttons' tooltips, for screens that can't show them */}
        {!isEditing && character.attacks.length > 0 && conditions.length > 0 && (
          <ul className={`hidden any-pointer-coarse:block mt-3 space-y-1 text-xs ${labelText}`}>
            {conditions.map((feature) => (
              <li key={feature.name}>
                <span className={`font-semibold ${subHeadingText}`}>{feature.label}:</span>{' '}
                {feature.condition}
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Cantrips */}
      {(character.cantrips && character.cantrips.length > 0) || isEditing ? (
        <div>
          <div className="flex items-center justify-between mb-4">
            <h3 className={`text-lg font-bold ${headingText}`}>Cantrips</h3>
            {isEditing && (
              <button onClick={handleAddCantrip} className={btnSmall}>
                + Add Cantrip
              </button>
            )}
          </div>
          {isEditing ? (
            <div className="space-y-3">
              {character.cantrips.map((cantrip, idx) => (
                <SpellEditForm
                  key={idx}
                  spell={cantrip}
                  isCantrip
                  onChange={(change) =>
                    handleCharacterChange(
                      'cantrips',
                      character.cantrips.map((c, i) => (i === idx ? { ...c, ...change } : c)),
                    )
                  }
                  onDelete={() => handleDeleteCantrip(idx)}
                />
              ))}
            </div>
          ) : (
            <div className="space-y-3">
              {character.cantrips.map((cantrip, idx) => {
                const attackConfig = getSpellAttackType(cantrip.name);
                const hasVarDamage = hasVariableDamage(cantrip.name);
                let altDamage: string | undefined;
                if (
                  hasVarDamage &&
                  attackConfig.variableDamage &&
                  attackConfig.variableDamage.length > 1
                ) {
                  altDamage = cantrip.altDamage || `1d${attackConfig.variableDamage[1].diceSides}`;
                }
                const healingInfo = detectHealingSpell(cantrip.name, cantrip.description);
                let healingFormula: string | undefined;
                if (healingInfo.isHealing) {
                  const healConfig = getHealingSpell(cantrip.name);
                  healingFormula =
                    healConfig && healConfig.healingDice !== '0'
                      ? healConfig.healingDice
                      : extractHealingFormulaFromDescription(cantrip.description) || undefined;
                }
                return (
                  <SpellEntry
                    key={idx}
                    name={cantrip.name}
                    level={cantrip.level}
                    school={cantrip.school}
                    castingTime={cantrip.castingTime}
                    range={cantrip.range}
                    duration={cantrip.duration}
                    description={cantrip.description}
                    concentration={cantrip.concentration}
                    ritual={cantrip.ritual}
                    components={cantrip.components}
                    attackType={cantrip.attackType || attackConfig.attackType}
                    damage={cantrip.damage}
                    altDamage={altDamage}
                    spellAttackBonus={character.spellAttackBonus}
                    spellSaveDC={cantrip.saveDC || character.spellSaveDC}
                    onRollAttack={handleRollAttack}
                    onRollDamage={handleRollDamage}
                    isHealing={healingInfo.isHealing}
                    healingFormula={healingFormula}
                    appliesModifier={healingInfo.appliesModifier}
                    onRollHealing={handleRollHealing}
                    higherLevels={cantrip.higherLevels}
                    editable={false}
                  />
                );
              })}
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
