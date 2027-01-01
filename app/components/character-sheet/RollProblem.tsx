import { btnSecondary, subHeadingText } from '~/utils/theme';

/** Damage or healing that couldn't be rolled. */
export interface RollProblemDetails {
  /** The attack, spell or feature. */
  name: string;
  /** What couldn't be read. */
  text: string;
  /** Set when the roll needs the weapon's own die, and the text has none. */
  missingDie?: boolean;
}

interface RollProblemProps {
  problem: RollProblemDetails | null;
  onDismiss: () => void;
}

const MAX_QUOTE = 80;
const quote = (text: string) =>
  `"${text.length > MAX_QUOTE ? `${text.slice(0, MAX_QUOTE).trimEnd()}…` : text}"`;

/** Says why nothing was rolled, over any section. It stays until dismissed or the next roll. */
export default function RollProblem({ problem, onDismiss }: RollProblemProps) {
  // The alert region is always there: screen readers announce only changes inside one.
  return (
    <div
      role="alert"
      className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] sm:bottom-4 z-30 px-4 pointer-events-none"
    >
      {problem && (
        <div className="pointer-events-auto mx-auto w-full max-w-md px-4 py-3 flex items-center gap-3 rounded-lg bg-gray-950 border-2 border-red-500 shadow-xl">
          <p className="flex-1 min-w-0 text-sm text-gray-300 break-words">
            <strong className={subHeadingText}>Can&apos;t roll {problem.name}.</strong>{' '}
            {problem.missingDie
              ? `No weapon die found in ${quote(problem.text)}.`
              : `${quote(problem.text)} isn't a damage formula. Use something like 1d8 + 3 fire, and put notes in (brackets).`}
          </p>
          <button onClick={onDismiss} className={`${btnSecondary} flex-shrink-0`}>
            Dismiss
          </button>
        </div>
      )}
    </div>
  );
}
