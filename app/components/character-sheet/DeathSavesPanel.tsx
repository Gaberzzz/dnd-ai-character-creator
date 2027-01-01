import type { CharacterData } from '~/types/character';
import { lifeState } from '~/utils/lifeState';
import { btnSecondary, labelText, touchTarget } from '~/utils/theme';

interface DeathSavesPanelProps {
  character: CharacterData;
  onSetDeathSaves: (successes: number, failures: number) => void;
  onSetStable: (stable: boolean) => void;
  onNotDead: () => void;
  onClose: () => void;
}

interface MarksProps {
  title: string;
  /** "success" or "failure" */
  one: string;
  many: string;
  count: number;
  onColor: string;
  onSet: (count: number) => void;
}

/** Tapping a mark sets the count to it. Tapping the last one that is on takes it away. */
function Marks({ title, one, many, count, onColor, onSet }: MarksProps) {
  return (
    <div>
      <span className={`block text-xs mb-1 ${labelText}`}>{title}</span>
      <div className="flex gap-1">
        {[1, 2, 3].map((n) => (
          <button
            key={n}
            onClick={() => onSet(n === count ? n - 1 : n)}
            aria-pressed={n <= count}
            aria-label={`${n} ${n === 1 ? one : many}`}
            className={`min-w-11 min-h-9 rounded border text-sm font-bold ${touchTarget} ${
              n <= count ? onColor : 'border-gray-500 text-gray-400 hover:bg-gray-600'
            }`}
          >
            {n <= count ? '●' : '○'}
          </button>
        ))}
      </div>
    </div>
  );
}

/** For dice rolled at the table, and for a DM's ruling. */
export default function DeathSavesPanel({
  character,
  onSetDeathSaves,
  onSetStable,
  onNotDead,
  onClose,
}: DeathSavesPanelProps) {
  const state = lifeState(character);
  const { successes, failures } = character.deathSaves ?? { successes: 0, failures: 0 };
  return (
    <div role="group" aria-label="Death saves" className="flex flex-wrap items-end gap-3">
      {state === 'dying' && (
        <>
          <Marks
            title="Successes"
            one="success"
            many="successes"
            count={successes}
            onColor="bg-green-700 border-green-300 text-white"
            onSet={(n) => onSetDeathSaves(n, failures)}
          />
          <Marks
            title="Failures"
            one="failure"
            many="failures"
            count={failures}
            onColor="bg-red-800 border-red-300 text-white"
            onSet={(n) => onSetDeathSaves(successes, n)}
          />
          <button onClick={() => onSetStable(true)} className={btnSecondary}>
            Stable
          </button>
        </>
      )}
      {state === 'stable' && (
        <button onClick={() => onSetStable(false)} className={btnSecondary}>
          Not stable
        </button>
      )}
      {state === 'dead' && (
        <button onClick={onNotDead} className={btnSecondary}>
          Not dead
        </button>
      )}
      <button onClick={onClose} className={`${btnSecondary} ml-auto`}>
        Close
      </button>
    </div>
  );
}
