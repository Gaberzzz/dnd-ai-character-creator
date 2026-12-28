import { useEffect, useMemo, useRef } from 'react';
import type { CharacterData } from '~/types/character';
import { CHANGE_GROUPS, diffCharacters, type CharacterChange } from '~/utils/characterDiff';
import { btnPrimary, btnSecondary, subHeadingText } from '~/utils/theme';

interface LevelUpReviewProps {
  before: CharacterData;
  after: CharacterData;
  onApply: () => void;
  onBack: () => void;
  onCancel: () => void;
}

const isLong = (change: CharacterChange) =>
  (change.before?.length ?? 0) + (change.after?.length ?? 0) > 60;

function Change({ change }: { change: CharacterChange }) {
  const { label, before, after } = change;
  const kind = before === undefined ? 'New' : after === undefined ? 'Removed' : null;
  return (
    <li className="min-w-0 text-sm break-words text-gray-200">
      {kind && (
        <span
          className={`mr-2 inline-block rounded px-1.5 text-xs font-semibold ${
            kind === 'New' ? 'bg-green-900 text-green-200' : 'bg-red-900 text-red-200'
          }`}
        >
          {kind}
        </span>
      )}
      <span className="font-medium">{label}</span>
      {isLong(change) ? (
        <>
          {before !== undefined && (
            <span className="mt-1 block whitespace-pre-wrap text-gray-400">
              {kind ? '' : 'Before: '}
              {before}
            </span>
          )}
          {after !== undefined && (
            <span className="mt-1 block whitespace-pre-wrap text-gray-300">
              {kind ? '' : 'After: '}
              {after}
            </span>
          )}
        </>
      ) : (
        <span className="text-gray-300">: {kind ? (after ?? before) : `${before} → ${after}`}</span>
      )}
    </li>
  );
}

/** Everything a level-up changes, before anything is saved. */
export default function LevelUpReview({
  before,
  after,
  onApply,
  onBack,
  onCancel,
}: LevelUpReviewProps) {
  const changes = useMemo(() => diffCharacters(before, after), [before, after]);
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => headingRef.current?.focus(), []);

  return (
    <div className="space-y-5">
      <div>
        <h2
          ref={headingRef}
          tabIndex={-1}
          className="text-xl font-semibold text-orange-400 outline-none"
        >
          Review your level-up
        </h2>
        <p className="text-sm text-gray-400">Nothing is saved until you apply it.</p>
      </div>
      {CHANGE_GROUPS.map((group) => {
        const inGroup = changes.filter((change) => change.group === group);
        if (inGroup.length === 0) return null;
        return (
          <section key={group} aria-label={group} className="border-t border-gray-700 pt-4">
            <h3 className={`mb-2 font-semibold ${subHeadingText}`}>{group}</h3>
            <ul className="space-y-2">
              {inGroup.map((change, i) => (
                <Change key={i} change={change} />
              ))}
            </ul>
          </section>
        );
      })}
      <div className="flex flex-wrap gap-2 border-t border-gray-700 pt-4">
        <button type="button" onClick={onApply} className={btnPrimary}>
          Apply level-up
        </button>
        <button type="button" onClick={onBack} className={btnSecondary}>
          Back to choices
        </button>
        <button type="button" onClick={onCancel} className={btnSecondary}>
          Cancel
        </button>
      </div>
    </div>
  );
}
