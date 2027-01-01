import { useState } from 'react';
import { Heart, Shield, Sword } from 'lucide-react';
import DamageCritSwitch from '~/components/character-sheet/DamageCritSwitch';
import RollRow from '~/components/character-sheet/RollRow';
import { useDismiss } from '~/hooks/useDismiss';
import type { CharacterData } from '~/types/character';
import {
  btnPrimary,
  btnSecondary,
  cardBg,
  divider,
  headingText,
  inputBase,
  labelText,
  subHeadingText,
} from '~/utils/theme';

interface VitalsStripProps {
  character: CharacterData;
  isEditing: boolean;
  calculatedInitiative: string;
  hpAdjustAmount: string;
  setHpAdjustAmount: (val: string) => void;
  handleApplyHealing: () => void;
  handleApplyDamage: () => void;
  handleSetTempHp: (value: string) => void;
  /** Called before typing temporary hit points, which then is one change to undo. */
  onStartTempHp: () => void;
  /** Absent above 0 hit points, where a crit changes nothing here. */
  damageCrit?: { on: boolean; toggle: () => void };
  onRollInitiative: () => void;
  saveEditing: () => void;
  cancelEditing: () => void;
}

/**
 * Below desktop width: the numbers needed on every turn, pinned to the top of the screen. The hit
 * point panel opens here, not at the bottom, so that the on-screen keyboard can't cover it.
 */
export default function VitalsStrip({
  character,
  isEditing,
  calculatedInitiative,
  hpAdjustAmount,
  setHpAdjustAmount,
  handleApplyHealing,
  handleApplyDamage,
  handleSetTempHp,
  onStartTempHp,
  damageCrit,
  onRollInitiative,
  saveEditing,
  cancelEditing,
}: VitalsStripProps) {
  const [panelOpen, setPanelOpen] = useState(false);
  const ref = useDismiss<HTMLDivElement>(panelOpen, () => setPanelOpen(false));

  const tempHp = parseInt(character.temporaryHitPoints) || 0;
  const noAmount = !(parseInt(hpAdjustAmount) > 0);
  const apply = (change: () => void) => {
    change();
    setPanelOpen(false);
  };

  const shell = `${cardBg} border-b ${divider} shadow-lg px-4 sm:px-6 pt-[env(safe-area-inset-top)]`;

  if (isEditing) {
    return (
      <div className={`${shell} flex items-center gap-2 min-h-14`}>
        <span className={`flex-1 min-w-0 truncate text-sm font-medium ${labelText}`}>Editing</span>
        <button onClick={cancelEditing} className={btnSecondary}>
          Cancel
        </button>
        <button onClick={saveEditing} className={btnPrimary}>
          Save
        </button>
      </div>
    );
  }

  return (
    <div ref={ref} className={`${shell} relative`}>
      <div className="flex flex-wrap items-center justify-between gap-x-3 min-h-14">
        <button
          onClick={() => setPanelOpen((open) => !open)}
          aria-expanded={panelOpen}
          aria-label={`Hit points ${character.currentHitPoints} of ${character.hitPointMaximum}${
            tempHp > 0 ? `, ${tempHp} temporary` : ''
          }. Change`}
          className="min-h-11 -ml-2 px-2 rounded-md bg-gray-700 flex items-center gap-1.5"
        >
          <Heart className={headingText} size={16} aria-hidden />
          <span className={`text-lg font-bold ${headingText}`}>{character.currentHitPoints}</span>
          <span className={`text-sm ${subHeadingText}`}>/ {character.hitPointMaximum}</span>
          {tempHp > 0 && <span className="text-sm text-sky-300">+{tempHp}</span>}
        </button>
        <div className="flex items-center gap-1">
          <Shield className={headingText} size={14} aria-hidden />
          <span className={`text-xs font-bold ${headingText}`}>AC</span>
          <span className={`text-lg font-bold ${subHeadingText}`}>{character.armorClass}</span>
        </div>
        <RollRow label={`Roll Initiative, ${calculatedInitiative}`} onRoll={onRollInitiative}>
          <Sword className={headingText} size={14} aria-hidden />
          <span className={`text-xs font-bold ${headingText}`}>Init</span>
          <span className={`text-lg font-bold ${subHeadingText}`}>{calculatedInitiative}</span>
        </RollRow>
      </div>

      {panelOpen && (
        <div
          role="group"
          aria-label="Change hit points"
          className={`absolute z-20 inset-x-0 top-full ${cardBg} border-b-2 border-orange-500 shadow-lg px-4 sm:px-6 py-3 space-y-3`}
        >
          <div className="flex flex-wrap items-end gap-2">
            <label className="flex-1 min-w-20">
              <span className={`block text-xs mb-1 ${labelText}`}>Amount</span>
              <input
                type="number"
                inputMode="numeric"
                min="0"
                autoFocus
                value={hpAdjustAmount}
                onChange={(e) => setHpAdjustAmount(e.target.value)}
                className={`w-full text-center ${inputBase}`}
              />
            </label>
            {damageCrit && <DamageCritSwitch on={damageCrit.on} onToggle={damageCrit.toggle} />}
            <button
              onClick={() => apply(handleApplyDamage)}
              disabled={noAmount}
              className="min-h-11 px-4 rounded-md text-sm font-medium text-white bg-red-800 disabled:bg-gray-600"
            >
              Damage
            </button>
            <button
              onClick={() => apply(handleApplyHealing)}
              disabled={noAmount}
              className="min-h-11 px-4 rounded-md text-sm font-medium text-white bg-green-700 disabled:bg-gray-600"
            >
              Heal
            </button>
          </div>
          <div className="flex items-end justify-between gap-2">
            <label className="w-28">
              <span className={`block text-xs mb-1 ${labelText}`}>Temporary HP</span>
              <input
                type="number"
                inputMode="numeric"
                min="0"
                value={tempHp || ''}
                placeholder="0"
                onFocus={onStartTempHp}
                onChange={(e) => handleSetTempHp(e.target.value)}
                className={`w-full text-center ${inputBase}`}
              />
            </label>
            <button onClick={() => setPanelOpen(false)} className={btnSecondary}>
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
