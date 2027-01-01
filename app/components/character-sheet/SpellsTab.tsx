import SpellEntry from '~/components/SpellEntry';
import SpellEditForm from '~/components/character-sheet/SpellEditForm';
import type { CharacterData, CharacterChangeHandler } from '~/types/character';
import {
  getSpellAttackType,
  alternateDamage,
  detectHealingSpell,
  getHealingSpell,
  extractHealingFormulaFromDescription,
} from '~/utils/spellAttackConfig';
import {
  calculateSpellSlots,
  calculateSorceryPoints,
  SPELL_LEVEL_LABELS,
} from '~/utils/characterUtils';
import {
  cardBgAlt,
  headingText,
  subHeadingText,
  labelText,
  btnSmall,
  touchTarget,
  divider,
} from '~/utils/theme';
import { spellKey, type CritSwitches } from '~/utils/critSwitches';

interface SpellsTabProps {
  character: CharacterData;
  isEditing: boolean;
  handleAddSpell: () => void;
  handleDeleteSpell: (index: number) => void;
  handleCharacterChange: CharacterChangeHandler;
  handleRollAttack: (weaponName: string, bonus: string) => void;
  handleRollDamage: (weaponName: string, damageFormula: string, diceSides?: number) => void;
  handleRollHealing: (spellName: string, healingFormula: string, applyModifier: boolean) => void;
  handleSpellSlotChange: (key: string, delta: number) => void;
  handleSorceryPointChange: (delta: number) => void;
  critSwitches: CritSwitches;
  onToggleCrit: (key: string) => void;
}

// Too small to tap accurately, so on touch screens they only show the count. The − and + buttons
// do the same at every size, which is also why the circles are hidden from screen readers.
const pip = 'w-4 h-4 rounded-full border transition-colors any-pointer-coarse:pointer-events-none';
const pipProps = { 'aria-hidden': true, tabIndex: -1 } as const;

/** Buttons that give back or use up one of a limited resource. */
function UseButtons({
  label,
  used,
  total,
  onChange,
}: {
  label: string;
  used: number;
  total: number;
  onChange: (delta: number) => void;
}) {
  const className = `w-5 h-5 rounded bg-gray-600 hover:bg-gray-500 text-gray-300 text-xs disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center ${touchTarget}`;
  return (
    <div className="flex gap-1 ml-auto">
      <button
        onClick={() => onChange(-1)}
        disabled={used === 0}
        aria-label={`Restore ${label}`}
        className={className}
      >
        −
      </button>
      <button
        onClick={() => onChange(1)}
        disabled={used >= total}
        aria-label={`Use ${label}`}
        className={className}
      >
        +
      </button>
    </div>
  );
}

function SpellSlotPips({
  total,
  used,
  onToggle,
}: {
  total: number;
  used: number;
  onToggle: (delta: number) => void;
}) {
  return (
    <div className="flex items-center gap-1">
      {Array.from({ length: total }).map((_, i) => {
        const isUsed = i < used;
        return (
          <button
            key={i}
            {...pipProps}
            onClick={() => onToggle(isUsed ? -1 : 1)}
            title={isUsed ? 'Mark slot available' : 'Mark slot used'}
            className={`${pip} ${
              isUsed
                ? 'bg-orange-500 border-orange-400'
                : 'bg-gray-700 border-gray-500 hover:border-orange-400'
            }`}
          />
        );
      })}
    </div>
  );
}

/** Measures the pinned area, because its height depends on the character's state and the font. */
function jumpToLevel(level: string) {
  const heading = document.getElementById(`spells-${level}`);
  if (!heading) return;
  const pinned = document.querySelector<HTMLElement>('[data-pinned]')?.offsetHeight ?? 0;
  const gap = 8;
  window.scrollTo(0, window.scrollY + heading.getBoundingClientRect().top - pinned - gap);
}

export default function SpellsTab({
  character,
  isEditing,
  handleAddSpell,
  handleDeleteSpell,
  handleCharacterChange,
  handleRollAttack,
  handleRollDamage,
  handleRollHealing,
  handleSpellSlotChange,
  handleSorceryPointChange,
  critSwitches,
  onToggleCrit,
}: SpellsTabProps) {
  const { slots, warlockSlots } = calculateSpellSlots(character);
  const usedSlots = character.usedSpellSlots || {};
  const totalSorceryPoints = calculateSorceryPoints(character);
  const usedSorceryPoints = character.usedSorceryPoints || 0;

  const hasAnySlots = slots.some((s) => s > 0) || !!warlockSlots;

  // Group spells by level for display mode
  const spellsByLevel: Record<string, CharacterData['spells']> = {};
  const spellIndexByLevel: Record<string, number[]> = {};
  character.spells.forEach((spell, idx) => {
    const lvl = spell.level || '0';
    if (!spellsByLevel[lvl]) {
      spellsByLevel[lvl] = [];
      spellIndexByLevel[lvl] = [];
    }
    spellsByLevel[lvl].push(spell);
    spellIndexByLevel[lvl].push(idx);
  });
  const sortedLevels = Object.keys(spellsByLevel).sort((a, b) => parseInt(a) - parseInt(b));

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h3 className={`text-lg font-bold ${headingText}`}>Spells</h3>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {isEditing && (
            <button onClick={handleAddSpell} className={btnSmall}>
              + Add Spell
            </button>
          )}
          <div className="flex flex-wrap gap-x-4 text-sm">
            <div>
              <span className={labelText}>Spell Save DC: </span>
              <span className={`font-bold ${subHeadingText}`}>{character.spellSaveDC}</span>
            </div>
            <div>
              <span className={labelText}>Spell Attack: </span>
              <span className={`font-bold ${subHeadingText}`}>{character.spellAttackBonus}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Spell Slot Tracker */}
      {hasAnySlots && (
        <div className={`${cardBgAlt} rounded-lg p-3 space-y-2`}>
          <h4 className={`text-sm font-semibold ${subHeadingText}`}>Spell Slots</h4>
          <div className="space-y-1">
            {slots.map((total, i) => {
              if (total === 0) return null;
              const level = i + 1;
              const key = String(level);
              const used = usedSlots[key] || 0;
              return (
                <div key={level} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className={`text-xs w-10 flex-shrink-0 ${labelText}`}>
                    {SPELL_LEVEL_LABELS[i]}
                  </span>
                  <SpellSlotPips
                    total={total}
                    used={used}
                    onToggle={(d) => handleSpellSlotChange(key, d)}
                  />
                  <span className={`text-xs ${labelText}`}>
                    {used}/{total}
                  </span>
                  <UseButtons
                    label={`a ${SPELL_LEVEL_LABELS[i]} level slot`}
                    used={used}
                    total={total}
                    onChange={(d) => handleSpellSlotChange(key, d)}
                  />
                </div>
              );
            })}
            {warlockSlots &&
              (() => {
                const key = 'warlock';
                const used = usedSlots[key] || 0;
                const { count, level } = warlockSlots;
                return (
                  <div
                    className={`flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 mt-1 border-t ${divider}`}
                  >
                    <span className={`text-xs w-10 flex-shrink-0 ${labelText}`}>Pact</span>
                    <SpellSlotPips
                      total={count}
                      used={used}
                      onToggle={(d) => handleSpellSlotChange(key, d)}
                    />
                    <span className={`text-xs ${labelText}`}>
                      {used}/{count} (lv{level})
                    </span>
                    <UseButtons
                      label="a pact slot"
                      used={used}
                      total={count}
                      onChange={(d) => handleSpellSlotChange(key, d)}
                    />
                  </div>
                );
              })()}
          </div>
        </div>
      )}

      {/* Sorcery Points Tracker */}
      {totalSorceryPoints > 0 && (
        <div className={`${cardBgAlt} rounded-lg p-3 space-y-2`}>
          <h4 className={`text-sm font-semibold ${subHeadingText}`}>Sorcery Points</h4>
          <div className="flex items-center gap-3">
            <div className="flex-1 min-w-0 flex items-center gap-1 flex-wrap">
              {Array.from({ length: totalSorceryPoints }).map((_, i) => {
                const isUsed = i < usedSorceryPoints;
                return (
                  <button
                    key={i}
                    onClick={() => handleSorceryPointChange(isUsed ? -1 : 1)}
                    title={isUsed ? 'Restore point' : 'Spend point'}
                    {...pipProps}
                    className={`${pip} ${
                      isUsed
                        ? 'bg-purple-500 border-purple-400'
                        : 'bg-gray-700 border-gray-500 hover:border-purple-400'
                    }`}
                  />
                );
              })}
            </div>
            <span className={`text-xs ${labelText}`}>
              {usedSorceryPoints}/{totalSorceryPoints}
            </span>
            <UseButtons
              label="a sorcery point"
              used={usedSorceryPoints}
              total={totalSorceryPoints}
              onChange={handleSorceryPointChange}
            />
          </div>
        </div>
      )}

      {/* Jump to a level */}
      {!isEditing && sortedLevels.length > 1 && (
        <div
          role="group"
          aria-label="Jump to spell level"
          className="xl:hidden flex flex-wrap gap-1"
        >
          {sortedLevels.map((lvl) => (
            <button
              key={lvl}
              onClick={() => jumpToLevel(lvl)}
              className="min-h-11 min-w-11 px-2 rounded bg-gray-700 text-sm font-medium text-gray-300"
            >
              {parseInt(lvl) === 0 ? 'Cantrip' : SPELL_LEVEL_LABELS[parseInt(lvl) - 1]}
            </button>
          ))}
        </div>
      )}

      {/* Spell list */}
      <div className="space-y-3">
        {character.spells.length === 0 ? (
          <p className="text-gray-500 italic">No spells known</p>
        ) : isEditing ? (
          // Edit mode: flat list (easier to manage)
          character.spells.map((spell, idx) => (
            <SpellEditForm
              key={idx}
              spell={spell}
              onChange={(change) =>
                handleCharacterChange(
                  'spells',
                  character.spells.map((s, i) => (i === idx ? { ...s, ...change } : s)),
                )
              }
              onDelete={() => handleDeleteSpell(idx)}
            />
          ))
        ) : (
          // Display mode: grouped by level
          sortedLevels.map((lvl) => (
            <div key={lvl} id={`spells-${lvl}`}>
              <div className={`flex items-center gap-2 mb-2`}>
                <div className={`flex-1 h-px bg-gray-600`} />
                <span className={`text-xs font-semibold uppercase tracking-wide ${labelText}`}>
                  {parseInt(lvl) === 0
                    ? 'Cantrip'
                    : `${SPELL_LEVEL_LABELS[parseInt(lvl) - 1]} Level`}
                </span>
                <div className={`flex-1 h-px bg-gray-600`} />
              </div>
              {spellsByLevel[lvl].map((spell, localIdx) => {
                const idx = spellIndexByLevel[lvl][localIdx];
                const spellConfig = getSpellAttackType(spell.name);
                const attackType = spell.attackType || spellConfig.attackType;
                const healingInfo = detectHealingSpell(spell.name, spell.description);
                let healingFormula: string | undefined;
                if (healingInfo.isHealing) {
                  const healConfig = getHealingSpell(spell.name);
                  healingFormula =
                    healConfig && healConfig.healingDice !== '0'
                      ? healConfig.healingDice
                      : extractHealingFormulaFromDescription(spell.description) || undefined;
                }
                return (
                  <SpellEntry
                    key={idx}
                    name={spell.name}
                    level={spell.level}
                    school={spell.school}
                    castingTime={spell.castingTime}
                    range={spell.range}
                    duration={spell.duration}
                    description={spell.description}
                    concentration={spell.concentration}
                    ritual={spell.ritual}
                    components={spell.components}
                    attackType={attackType}
                    damage={spell.damage}
                    altDamage={alternateDamage(spell.name, spell.damage)}
                    spellAttackBonus={character.spellAttackBonus}
                    spellSaveDC={spell.saveDC || character.spellSaveDC}
                    onRollAttack={handleRollAttack}
                    onRollDamage={handleRollDamage}
                    critOn={critSwitches.has(spellKey(spell.name))}
                    onToggleCrit={() => onToggleCrit(spellKey(spell.name))}
                    isHealing={healingInfo.isHealing}
                    healingFormula={healingFormula}
                    appliesModifier={healingInfo.appliesModifier}
                    onRollHealing={handleRollHealing}
                    higherLevels={spell.higherLevels}
                    editable={false}
                  />
                );
              })}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
