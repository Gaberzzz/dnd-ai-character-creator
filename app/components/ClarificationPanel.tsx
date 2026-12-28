import { useEffect, useRef, useState } from 'react';
import { FeatIncreaseFields } from '~/components/AdvancementFields';
import type { LevelUpQuestion } from '~/hooks/useLevelUp';
import type { FeatIncrease, Scores } from '~/utils/levelUpRules';
import { btnSecondary } from '~/utils/theme';

interface ClarificationPanelProps {
  question: LevelUpQuestion;
  loading: boolean;
  /** The scores a feat would raise, and whether it is an Epic Boon. */
  scores: Scores;
  epicBoon: boolean;
  onAnswer: (answer: string[], increase?: FeatIncrease | null) => void;
  onBack: () => void;
}

const PLACEHOLDERS: Record<LevelUpQuestion['kind'], string> = {
  subclass: 'Another subclass',
  feat: 'Another feat',
  spells: 'Other spells, separated by commas',
  other: 'Your answer',
};

/** One question from the AI. Give it a new `key` for each question, so that it starts empty. */
export default function ClarificationPanel({
  question: { kind, question, options, context },
  loading,
  scores,
  epicBoon,
  onAnswer,
  onBack,
}: ClarificationPanelProps) {
  const [picked, setPicked] = useState<string[]>([]);
  const [typed, setTyped] = useState('');
  const [increase, setIncrease] = useState<FeatIncrease | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  // The question replaces the form, so take the player to it.
  useEffect(() => headingRef.current?.focus(), []);

  // A subclass or a plain choice is answered by pressing it. The others are collected first.
  const collects = kind === 'spells' || kind === 'feat';
  const typedAnswers = (kind === 'spells' ? typed.split(',') : [typed])
    .map((t) => t.trim())
    .filter(Boolean);
  const names = kind === 'spells' ? [...picked, ...typedAnswers] : [...typedAnswers, ...picked];
  const answer = kind === 'spells' ? [...new Set(names)] : names.slice(0, 1);

  const press = (option: string) => {
    if (!collects) return onAnswer([option]);
    if (picked.includes(option)) return setPicked(picked.filter((p) => p !== option));
    setPicked(kind === 'spells' ? [...picked, option] : [option]);
    if (kind === 'feat') setTyped('');
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (answer.length > 0 && !loading) onAnswer(answer, increase);
      }}
      className="space-y-3 rounded-md border border-orange-500 bg-gray-800 p-4"
    >
      <h2
        ref={headingRef}
        tabIndex={-1}
        className="font-medium break-words text-orange-300 outline-none"
      >
        {question}
      </h2>
      {context && (
        <p className="text-sm break-words whitespace-pre-wrap text-gray-400">{context}</p>
      )}
      <fieldset disabled={loading} className="min-w-0 space-y-3">
        {options.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {options.map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={collects ? picked.includes(option) : undefined}
                onClick={() => press(option)}
                className={`min-h-11 max-w-full rounded-md border px-4 py-2 text-sm font-medium break-words text-white disabled:opacity-50 ${
                  !collects || picked.includes(option)
                    ? 'border-orange-500 bg-orange-600 hover:bg-orange-700'
                    : 'border-gray-600 bg-gray-700 hover:bg-gray-600'
                }`}
              >
                {option}
              </button>
            ))}
          </div>
        )}
        <input
          type="text"
          value={typed}
          onChange={(e) => {
            setTyped(e.target.value);
            if (kind === 'feat') setPicked([]);
          }}
          placeholder={PLACEHOLDERS[kind]}
          aria-label="Your answer"
          className="min-h-11 w-full rounded-md border border-orange-500 bg-gray-800 p-2 text-orange-300 placeholder-gray-500"
        />
        {kind === 'feat' && (
          <FeatIncreaseFields
            increase={increase}
            scores={scores}
            epicBoon={epicBoon}
            onChange={setIncrease}
          />
        )}
      </fieldset>
      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          disabled={loading || answer.length === 0}
          className="min-h-11 rounded-md bg-orange-600 px-4 py-2 font-medium text-white hover:bg-orange-700 disabled:opacity-50"
        >
          {loading ? 'Working on it...' : 'Submit'}
        </button>
        <button type="button" onClick={onBack} className={btnSecondary}>
          Back to choices
        </button>
      </div>
    </form>
  );
}
