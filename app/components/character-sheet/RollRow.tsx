import type { ReactNode } from 'react';
import { Dice5 } from 'lucide-react';
import { bodyText, rollRow, subHeadingText } from '~/utils/theme';

interface RollRowProps {
  /** What screen readers say: the roll and its number. */
  label: string;
  onRoll: () => void;
  className?: string;
  children: ReactNode;
}

/** A row that rolls wherever it is tapped. Nothing inside it can be a control of its own. */
export default function RollRow({ label, onRoll, className = '', children }: RollRowProps) {
  return (
    <button onClick={onRoll} aria-label={label} title={label} className={`${rollRow} ${className}`}>
      <span className="flex-1 min-w-0 flex items-center gap-2">{children}</span>
      <Dice5 className="w-4 h-4 flex-shrink-0 text-orange-400" aria-hidden />
    </button>
  );
}

interface ProficientRowProps {
  /** "Roll Wisdom Save" */
  label: string;
  name: string;
  value: string;
  proficient: boolean;
  onRoll: () => void;
  className?: string;
}

/** A save or a skill, with a filled box when the character is proficient. */
export function ProficientRow({
  label,
  name,
  value,
  proficient,
  onRoll,
  className = '',
}: ProficientRowProps) {
  return (
    <RollRow
      label={`${label}, ${value}${proficient ? ', proficient' : ''}`}
      onRoll={onRoll}
      className={`w-full ${className}`}
    >
      <span
        aria-hidden
        className={`w-3 h-3 flex-shrink-0 rounded-sm border border-orange-400 ${proficient ? 'bg-orange-400' : ''}`}
      />
      <span className={`text-xs flex-1 min-w-0 break-words ${bodyText}`}>{name}</span>
      <span className={`text-xs font-bold ${subHeadingText}`}>{value}</span>
    </RollRow>
  );
}
