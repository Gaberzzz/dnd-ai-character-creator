import type { CharacterData } from '~/types/character';
import { SPELL_LEVEL_LABELS } from '~/utils/characterUtils';
import { concentrationBonus, concentrationDC } from '~/utils/concentration';
import { bodyText, btnSecondary, subHeadingText } from '~/utils/theme';

interface ConcentrationPanelProps {
  character: CharacterData;
  onResolveSave: (passed: boolean) => void;
  onEnd: () => void;
  onClose: () => void;
}

/** For saves rolled at the table, a DM's ruling, and letting a spell go. */
export default function ConcentrationPanel({
  character,
  onResolveSave,
  onEnd,
  onClose,
}: ConcentrationPanelProps) {
  const on = character.concentratingOn;
  if (!on) return null;
  const saves = on.saves ?? [];
  return (
    <div role="group" aria-label="Concentration" className="space-y-2">
      <p className={`text-sm font-semibold break-words ${subHeadingText}`}>
        {on.spell}
        {on.level && `, ${SPELL_LEVEL_LABELS[on.level - 1]} level`}
      </p>
      {saves.length > 0 && (
        <p className={`text-sm ${bodyText}`}>
          {saves.length === 1 ? 'Constitution save due: ' : 'Constitution saves due, in order: '}
          {saves.map((damage) => `DC ${concentrationDC(damage)} for ${damage} damage`).join('; ')}
        </p>
      )}
      {saves.length > 0 && concentrationBonus(character) === null && (
        <p role="alert" className="text-sm text-amber-300">
          There is no Constitution save bonus that the sheet can read, so this save can&apos;t be
          rolled here. Roll it yourself and mark the result.
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {saves.length > 0 && (
          <>
            <button onClick={() => onResolveSave(true)} className={btnSecondary}>
              Passed
            </button>
            <button onClick={() => onResolveSave(false)} className={btnSecondary}>
              Failed
            </button>
          </>
        )}
        <button onClick={onEnd} className={btnSecondary}>
          End concentration
        </button>
        <button onClick={onClose} className={`${btnSecondary} ml-auto`}>
          Close
        </button>
      </div>
    </div>
  );
}
