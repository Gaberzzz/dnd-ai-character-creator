import { useEffect, useId, useRef } from 'react';
import type { CharacterData } from '~/types/character';
import { castOptions, type CastHow, type Spell } from '~/utils/spellRolls';
import { bodyText, touchTarget } from '~/utils/theme';

interface CastPickerProps {
  character: CharacterData;
  spell: Spell;
  isCantrip: boolean;
  onCast: (how: CastHow) => void;
  onCancel: () => void;
}

const choice = `px-3 py-1.5 text-sm text-left rounded border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400 ${touchTarget}`;

/** The ways to cast a spell. Choosing one casts it at once. */
export default function CastPicker({
  character,
  spell,
  isCantrip,
  onCast,
  onCancel,
}: CastPickerProps) {
  const { options, reason } = castOptions(character, spell, isCantrip);
  const ends = spell.concentration ? character.concentratingOn?.spell : undefined;
  const first = useRef<HTMLButtonElement>(null);
  const aboutId = useId();
  useEffect(() => first.current?.focus(), []);

  return (
    <div
      role="group"
      aria-label={`Cast ${spell.name} with`}
      className="mt-2 rounded-lg border border-orange-500 bg-gray-900/40 p-2 space-y-2"
    >
      {(ends || reason) && (
        // Read out with the first choice, which has the focus.
        <div id={aboutId} className={`space-y-1 text-sm ${bodyText}`}>
          {ends && <p className="font-semibold text-amber-300">This ends {ends}.</p>}
          {reason && <p>{reason}.</p>}
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {options.map(({ how, label }, i) => (
          <button
            key={label}
            ref={i === 0 ? first : undefined}
            aria-describedby={i === 0 && (ends || reason) ? aboutId : undefined}
            onClick={() => onCast(how)}
            className={`${choice} border-orange-400 bg-orange-700 hover:bg-orange-600 text-white`}
          >
            {label}
          </button>
        ))}
        <button
          onClick={onCancel}
          className={`${choice} border-gray-500 bg-gray-700 hover:bg-gray-600 ${bodyText}`}
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
