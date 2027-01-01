import SpellEntry from '~/components/SpellEntry';
import ResourceTracker from '~/components/character-sheet/ResourceTracker';
import SpellEditForm from '~/components/character-sheet/SpellEditForm';
import type { LastCast } from '~/hooks/useCharacterSheet';
import type { CharacterData, CharacterChangeHandler } from '~/types/character';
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
  divider,
} from '~/utils/theme';
import { spellKey, type CritSwitches } from '~/utils/critSwitches';
import { spellLevel, type CastHow } from '~/utils/spellRolls';

interface SpellsTabProps {
  character: CharacterData;
  isEditing: boolean;
  handleAddSpell: () => void;
  handleDeleteSpell: (index: number) => void;
  handleCharacterChange: CharacterChangeHandler;
  handleRollAttack: (weaponName: string, bonus: string) => void;
  handleRollDamage: (weaponName: string, damageFormula: string, diceSides?: number) => void;
  handleRollHealing: (spellName: string, healingFormula: string) => void;
  handleCast: (list: LastCast['list'], index: number, how: CastHow) => void;
  lastCast: LastCast | null;
  handleSpellSlotChange: (key: string, delta: number) => void;
  handleSorceryPointChange: (delta: number) => void;
  critSwitches: CritSwitches;
  onToggleCrit: (key: string) => void;
}

const UNKNOWN = 'unknown';
const SLOT_COLOR = 'bg-orange-500 border-orange-300 hover:border-white';
const POINT_COLOR = 'bg-purple-500 border-purple-300 hover:border-white';

const levelHeading = (level: string) =>
  level === UNKNOWN
    ? 'Level unknown'
    : level === '0'
      ? 'Cantrip'
      : `${SPELL_LEVEL_LABELS[Number(level) - 1]} Level`;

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
  handleCast,
  lastCast,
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

  // Group spells by level for display mode, with each spell's place in the whole list
  const spellsByLevel: Record<string, number[]> = {};
  character.spells.forEach((spell, idx) => {
    const level = String(spellLevel(spell, false) ?? UNKNOWN);
    (spellsByLevel[level] ??= []).push(idx);
  });
  const order = (level: string) => (level === UNKNOWN ? 10 : Number(level));
  const sortedLevels = Object.keys(spellsByLevel).sort((a, b) => order(a) - order(b));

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
              const key = String(i + 1);
              return (
                <ResourceTracker
                  key={key}
                  title={SPELL_LEVEL_LABELS[i]}
                  one={`a ${SPELL_LEVEL_LABELS[i]} level slot`}
                  used={usedSlots[key] || 0}
                  total={total}
                  color={SLOT_COLOR}
                  onChange={(d) => handleSpellSlotChange(key, d)}
                />
              );
            })}
            {warlockSlots && (
              <div className={`pt-1 mt-1 border-t ${divider}`}>
                <ResourceTracker
                  title="Pact"
                  one="a pact slot"
                  note={`(${SPELL_LEVEL_LABELS[warlockSlots.level - 1]} level)`}
                  used={usedSlots.warlock || 0}
                  total={warlockSlots.count}
                  color={SLOT_COLOR}
                  onChange={(d) => handleSpellSlotChange('warlock', d)}
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Sorcery Points Tracker */}
      {totalSorceryPoints > 0 && (
        <div className={`${cardBgAlt} rounded-lg p-3 space-y-2`}>
          <h4 className={`text-sm font-semibold ${subHeadingText}`}>Sorcery Points</h4>
          <ResourceTracker
            one="a sorcery point"
            used={usedSorceryPoints}
            total={totalSorceryPoints}
            color={POINT_COLOR}
            onChange={handleSorceryPointChange}
          />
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
              {levelHeading(lvl).replace(' Level', '')}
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
                  {levelHeading(lvl)}
                </span>
                <div className={`flex-1 h-px bg-gray-600`} />
              </div>
              {spellsByLevel[lvl].map((idx) => {
                const spell = character.spells[idx];
                return (
                  <SpellEntry
                    key={idx}
                    character={character}
                    spell={spell}
                    lastCast={
                      lastCast?.list === 'spells' && lastCast.index === idx ? lastCast : undefined
                    }
                    onCast={(how) => handleCast('spells', idx, how)}
                    onRollAttack={handleRollAttack}
                    onRollDamage={handleRollDamage}
                    onRollHealing={handleRollHealing}
                    critOn={critSwitches.has(spellKey(spell.name))}
                    onToggleCrit={() => onToggleCrit(spellKey(spell.name))}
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
