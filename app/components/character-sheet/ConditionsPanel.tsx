import { useState } from 'react';
import { Check } from 'lucide-react';
import type { CharacterData } from '~/types/character';
import { CONDITIONS, exhaustionReminder, MAX_EXHAUSTION } from '~/utils/conditions';
import {
  bodyText,
  btnSecondary,
  cardBg,
  divider,
  headingText,
  subHeadingText,
} from '~/utils/theme';

interface ConditionsPanelProps {
  character: CharacterData;
  onToggleCondition: (key: string) => void;
  onSetExhaustion: (level: number) => void;
  onClose: () => void;
}

/** Every condition with what it does, so that looking one up needs no extra tap. */
export default function ConditionsPanel({
  character,
  onToggleCondition,
  onSetExhaustion,
  onClose,
}: ConditionsPanelProps) {
  const active = character.conditions ?? [];
  // Worked out once, when the panel opens, so that no row moves under a finger.
  const [rows] = useState(() => {
    const on = (key: string) => Number(active.includes(key));
    return [...CONDITIONS].sort((a, b) => on(b.key) - on(a.key));
  });
  const level = character.exhaustion ?? 0;

  return (
    <div role="group" aria-label="Conditions">
      <div className="flex items-center gap-2">
        <div className="flex-1 min-w-0">
          <div className={`text-sm font-semibold ${subHeadingText}`}>Exhaustion {level}</div>
          <p className={`text-xs ${bodyText}`}>{exhaustionReminder(level)}</p>
        </div>
        <button
          onClick={() => onSetExhaustion(level - 1)}
          disabled={level === 0}
          aria-label="Less exhaustion"
          className={`${btnSecondary} disabled:opacity-50`}
        >
          −
        </button>
        <button
          onClick={() => onSetExhaustion(level + 1)}
          disabled={level === MAX_EXHAUSTION}
          aria-label="More exhaustion"
          className={`${btnSecondary} disabled:opacity-50`}
        >
          +
        </button>
      </div>
      <ul className={`mt-2 border-t ${divider}`}>
        {rows.map(({ key, name, reminder }) => {
          const on = active.includes(key);
          return (
            <li key={key}>
              <button
                role="switch"
                aria-checked={on}
                aria-label={name}
                aria-describedby={`condition-${key}`}
                onClick={() => onToggleCondition(key)}
                className={`w-full min-h-11 py-1.5 px-2 flex items-start gap-2 text-left rounded ${
                  on ? 'bg-orange-900/60' : 'hover:bg-gray-700'
                }`}
              >
                <span
                  aria-hidden
                  className={`mt-0.5 w-4 h-4 flex-shrink-0 rounded-sm border border-orange-400 ${
                    on ? 'bg-orange-400 text-gray-950' : 'text-transparent'
                  }`}
                >
                  <Check className="w-full h-full" />
                </span>
                <span className="min-w-0">
                  <span className={`block text-sm font-semibold ${headingText}`}>{name}</span>
                  <span id={`condition-${key}`} className={`block text-xs ${bodyText}`}>
                    {reminder}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <div className={`sticky -bottom-3 -mb-3 py-2 flex justify-end border-t ${cardBg} ${divider}`}>
        <button onClick={onClose} className={btnSecondary}>
          Close
        </button>
      </div>
    </div>
  );
}
