import { Check } from 'lucide-react';
import type { RollMode } from '~/utils/diceRoller';
import { cardBg, divider, labelText } from '~/utils/theme';

interface RollModeBarProps {
  mode: RollMode;
  onChange: (mode: RollMode) => void;
}

const MODES: { mode: RollMode; label: string }[] = [
  { mode: 'disadvantage', label: 'Disadvantage' },
  { mode: 'normal', label: 'Normal' },
  { mode: 'advantage', label: 'Advantage' },
];

/** How the next attack, save, check or initiative roll is made. It goes back to normal after one. */
export default function RollModeBar({ mode, onChange }: RollModeBarProps) {
  return (
    <div
      role="group"
      aria-label="Next d20 roll"
      className={`${cardBg} border-b ${divider} shadow-lg px-4 sm:px-6 py-1 flex flex-wrap items-center gap-1`}
    >
      <span className={`max-sm:hidden mr-2 text-xs ${labelText}`} aria-hidden>
        Next d20 roll
      </span>
      {MODES.map((option) => {
        const chosen = option.mode === mode;
        return (
          <button
            key={option.mode}
            onClick={() => onChange(option.mode)}
            aria-pressed={chosen}
            className={`max-sm:flex-auto min-h-9 any-pointer-coarse:min-h-11 px-1.5 sm:px-4 inline-flex items-center justify-center gap-1 rounded text-sm font-medium transition-colors ${
              chosen ? 'bg-orange-700 text-white' : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
            }`}
          >
            {chosen && <Check className="w-4 h-4 flex-shrink-0" aria-hidden />}
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
