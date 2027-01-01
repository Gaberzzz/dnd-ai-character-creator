import { useEffect } from 'react';
import NaturalBadge from '~/components/character-sheet/NaturalBadge';
import type { RollResult } from '~/utils/diceRoller';
import { headingText, subHeadingText } from '~/utils/theme';

interface RollToastProps {
  roll: RollResult | null;
  /** What the roll did to the Crit switches or the death saves, if anything. */
  rollNotice: string;
  onDismiss: () => void;
  /**
   * On phones, where it goes so that it doesn't cover the controls at the top of the section:
   * 'push' moves the page down, and 'bottom' sits above the bottom bar, so no row moves under a
   * finger. Otherwise it covers the top of the page.
   */
  onPhones?: 'push' | 'bottom';
}

const VISIBLE_MS = 6000;

const ON_PHONES = {
  push: 'max-sm:static max-sm:empty:pt-0',
  bottom: 'max-sm:fixed max-sm:top-auto max-sm:bottom-[calc(4rem+env(safe-area-inset-bottom))]',
};

/** The newest roll made on this device, shown over any section. Tap to dismiss. */
export default function RollToast({ roll, rollNotice, onDismiss, onPhones }: RollToastProps) {
  useEffect(() => {
    if (!roll) return;
    const timer = setTimeout(onDismiss, VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [roll, onDismiss]);

  // The status region is always there: screen readers announce only changes inside one.
  return (
    <div
      role="status"
      className={`absolute inset-x-0 top-full px-4 pt-2 pointer-events-none ${
        onPhones ? ON_PHONES[onPhones] : ''
      }`}
    >
      {roll && (
        <button
          key={roll.id}
          onClick={onDismiss}
          className="pointer-events-auto mx-auto w-full max-w-md min-h-14 px-4 py-2 flex items-center gap-3 text-left rounded-lg bg-gray-950 border-2 border-orange-500 shadow-xl"
        >
          <span className="flex-1 min-w-0">
            <span className={`block font-semibold capitalize break-words ${subHeadingText}`}>
              {roll.name}
            </span>
            <span className="block text-sm font-mono text-gray-300 break-words">
              {roll.breakdown}
            </span>
            <NaturalBadge natural={roll.natural} />
            {rollNotice && <span className={`block text-sm ${headingText}`}>{rollNotice}</span>}
          </span>
          <span className={`text-3xl font-bold ${headingText}`}>{roll.total}</span>
        </button>
      )}
    </div>
  );
}
