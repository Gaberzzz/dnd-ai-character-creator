import { ChevronDown, X, Dice5 } from 'lucide-react';
import SpellEntry from '~/components/SpellEntry';
import CritSwitch from '~/components/character-sheet/CritSwitch';
import RollRow from '~/components/character-sheet/RollRow';
import SpellEditForm from '~/components/character-sheet/SpellEditForm';
import PlayStyleSection from '~/components/character-sheet/PlayStyleSection';
import type { CharacterData, CharacterChangeHandler } from '~/types/character';
import { attackKey, spellKey, type CritSwitches } from '~/utils/critSwitches';
import { attackLabel, readAttackBonus } from '~/utils/attacks';
import {
  getBonusDamageFeatures,
  type BonusDamageFeature,
  type SmiteOption,
} from '~/utils/bonusDamageFeatures';
import {
  getSpellAttackType,
  alternateDamage,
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
  touchTarget,
  divider,
} from '~/utils/theme';

interface ActionsTabProps {
  character: CharacterData;
  isEditing: boolean;
  openSmitePicker: string | null;
  setOpenSmitePicker: (key: string | null) => void;
  handleCharacterChange: CharacterChangeHandler;
  handleAttackChange: (index: number, key: 'name' | 'atkBonus' | 'damage', value: string) => void;
  handleAddAttack: () => void;
  handleDeleteAttack: (index: number) => void;
  handleAddCantrip: () => void;
  handleDeleteCantrip: (index: number) => void;
  handleRollAttack: (weaponName: string, bonus: string, key?: string) => void;
  handleRollDamage: (
    weaponName: string,
    damageFormula: string,
    diceSides?: number,
    key?: string,
  ) => void;
  handleRollHealing: (spellName: string, healingFormula: string, applyModifier: boolean) => void;
  handleRollBonusDamage: (feature: BonusDamageFeature, weaponDamage: string, key: string) => void;
  handleRollSmite: (featureName: string, option: SmiteOption, key: string) => void;
  critSwitches: CritSwitches;
  onToggleCrit: (key: string) => void;
}

/** "+7 to hit" or "DEX save, DC 13". Screen readers get the ability's full name. */
function AttackBonusText({ text }: { text: string }) {
  const { shown, spoken } = attackLabel(text);
  const className = `text-sm font-medium ${subHeadingText}`;
  if (shown === spoken) return <span className={className}>{shown}</span>;
  return (
    <>
      <span aria-hidden="true" className={className}>
        {shown}
      </span>
      <span className="sr-only">{spoken}</span>
    </>
  );
}

interface AttackRowsProps {
  attack: CharacterData['attacks'][number];
  crit: boolean;
  onRollAttack: () => void;
  onRollDamage: () => void;
  onToggleCrit: () => void;
}

/** An attack's to-hit row, its damage row and its Crit switch. */
function AttackRows({ attack, crit, onRollAttack, onRollDamage, onToggleCrit }: AttackRowsProps) {
  const { name, atkBonus, damage } = attack;
  const { kind } = readAttackBonus(atkBonus);
  const title = (
    <span className="flex-1 min-w-0 flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
      <span className={`min-w-0 break-words font-bold ${subHeadingText}`}>{name}</span>
      <AttackBonusText text={atkBonus} />
    </span>
  );
  return (
    <>
      {kind === 'hit' ? (
        <RollRow
          label={`Roll ${name} Attack, ${attackLabel(atkBonus).spoken}`}
          onRoll={onRollAttack}
          className="w-full mb-2"
        >
          {title}
        </RollRow>
      ) : (
        <div className="flex mb-2">{title}</div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {damage?.trim() && (
          <RollRow
            label={`Roll ${name} Damage, ${damage}`}
            onRoll={onRollDamage}
            className="flex-1 basis-40"
          >
            <span className={`text-sm flex-1 min-w-0 break-words ${bodyText}`}>{damage}</span>
          </RollRow>
        )}
        {kind !== 'save' && <CritSwitch name={name} on={crit} onToggle={onToggleCrit} />}
      </div>
    </>
  );
}

export default function ActionsTab({
  character,
  isEditing,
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
  handleRollSmite,
  critSwitches,
  onToggleCrit,
}: ActionsTabProps) {
  const bonusDamage = character.attacks.map((attack, idx) =>
    isEditing ? [] : getBonusDamageFeatures(character, attack, critSwitches.has(attackKey(idx))),
  );
  // Each feature once, however many attacks offer it
  const conditions = [
    ...new Map(bonusDamage.flat().map((feature) => [feature.name, feature] as const)).values(),
  ].filter((feature) => feature.condition);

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
                {isEditing ? (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 mb-2">
                      <input
                        type="text"
                        aria-label={`Name of weapon ${idx + 1}`}
                        value={attack.name}
                        onChange={(e) => handleAttackChange(idx, 'name', e.target.value)}
                        className={`flex-1 min-w-40 font-bold ${inputAccent}`}
                      />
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
                    </div>
                    <input
                      type="text"
                      aria-label={`${attack.name} damage`}
                      value={attack.damage}
                      onChange={(e) => handleAttackChange(idx, 'damage', e.target.value)}
                      className={`w-full text-sm ${inputBase}`}
                    />
                  </>
                ) : (
                  <AttackRows
                    attack={attack}
                    crit={critSwitches.has(attackKey(idx))}
                    onRollAttack={() =>
                      handleRollAttack(attack.name, attack.atkBonus, attackKey(idx))
                    }
                    onRollDamage={() =>
                      handleRollDamage(attack.name, attack.damage, undefined, attackKey(idx))
                    }
                    onToggleCrit={() => onToggleCrit(attackKey(idx))}
                  />
                )}
                {/* Bonus Damage Feature Buttons */}
                {bonusDamage[idx].length > 0 && (
                  <div className={`flex flex-wrap gap-1.5 mt-2 pt-2 border-t ${divider}`}>
                    {bonusDamage[idx].map((feature, fIdx) => {
                      const pickerKey = `${feature.name}-${idx}`;
                      const isPickerOpen = openSmitePicker === pickerKey;
                      if (feature.options) {
                        if (feature.options.every((opt) => opt.left === 0)) {
                          return (
                            <button
                              key={fIdx}
                              disabled
                              className={`px-2 py-1 text-xs bg-gray-600 text-gray-300 rounded cursor-not-allowed ${touchTarget}`}
                              title={feature.condition}
                            >
                              {feature.name}: no slots left
                            </button>
                          );
                        }
                        return (
                          <div key={fIdx} className="relative">
                            <button
                              onClick={() => setOpenSmitePicker(isPickerOpen ? null : pickerKey)}
                              aria-expanded={isPickerOpen}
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
                                className={`max-sm:static absolute left-0 top-full mt-1 ${cardBgAlt} border border-orange-500 rounded-lg shadow-lg z-10 min-w-[220px]`}
                              >
                                {feature.options.map((opt, oIdx) => (
                                  <button
                                    key={oIdx}
                                    disabled={opt.left === 0}
                                    onClick={() =>
                                      handleRollSmite(feature.name, opt, attackKey(idx))
                                    }
                                    className={`w-full text-left px-3 py-1.5 text-xs enabled:hover:bg-gray-600 ${bodyText} enabled:hover:text-orange-300 disabled:opacity-50 disabled:cursor-not-allowed transition-colors first:rounded-t-lg last:rounded-b-lg any-pointer-coarse:min-h-11 flex items-center justify-between gap-2`}
                                  >
                                    <span>
                                      {opt.label} · {opt.left} left
                                    </span>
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
                          onClick={() =>
                            handleRollBonusDamage(feature, attack.damage, attackKey(idx))
                          }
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
                    altDamage={alternateDamage(cantrip.name, cantrip.damage)}
                    spellAttackBonus={character.spellAttackBonus}
                    spellSaveDC={cantrip.saveDC || character.spellSaveDC}
                    onRollAttack={handleRollAttack}
                    onRollDamage={handleRollDamage}
                    critOn={critSwitches.has(spellKey(cantrip.name))}
                    onToggleCrit={() => onToggleCrit(spellKey(cantrip.name))}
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
