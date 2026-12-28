import { useState } from 'react';
import { ABILITIES, type Ability } from '~/utils/characterDerive';
import {
  FIELD_LABELS,
  type Asi,
  type FeatChoice,
  type FeatIncrease,
  type Scores,
} from '~/utils/levelUpRules';
import { inputBase, labelText } from '~/utils/theme';

/** A radio or checkbox with its label, big enough to tap. */
export function Choice({
  type,
  name,
  checked,
  onChange,
  children,
}: {
  type: 'radio' | 'checkbox';
  name?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  children: React.ReactNode;
}) {
  return (
    <label
      className={`flex min-h-11 min-w-0 cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm text-gray-200 has-focus-visible:ring-2 has-focus-visible:ring-orange-400 ${
        checked ? 'border-orange-500 bg-gray-700' : 'border-gray-600 bg-gray-800'
      }`}
    >
      <input
        type={type}
        name={name}
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="shrink-0 accent-orange-500"
      />
      <span className="min-w-0 break-words">{children}</span>
    </label>
  );
}

interface AsiFieldsProps {
  /** Keeps the radio groups of two editors apart. */
  id: string;
  asi: Asi;
  /** The scores before these points. */
  scores: Scores;
  onChange: (asi: Asi) => void;
}

/** +2 to one ability, or +1 to each of two. */
export function AsiFields({ id, asi, scores, onChange }: AsiFieldsProps) {
  const [amount, setAmount] = useState(Object.values(asi).includes(1) ? 1 : 2);
  const chosen = ABILITIES.filter((a) => asi[a]);

  const toggle = (ability: Ability) => {
    const rest = chosen.filter((a) => a !== ability);
    // One ability for +2, two for +1. A further pick replaces the oldest.
    const next = chosen.includes(ability) ? rest : [...rest, ability].slice(amount === 2 ? -1 : -2);
    onChange(Object.fromEntries(next.map((a) => [a, amount])));
  };
  const changeAmount = (next: number) => {
    setAmount(next);
    onChange({});
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <Choice
          type="radio"
          name={`${id}-points`}
          checked={amount === 2}
          onChange={() => changeAmount(2)}
        >
          +2 to one score
        </Choice>
        <Choice
          type="radio"
          name={`${id}-points`}
          checked={amount === 1}
          onChange={() => changeAmount(1)}
        >
          +1 to two scores
        </Choice>
      </div>
      <div className="grid grid-cols-1 gap-2 min-[360px]:grid-cols-2 sm:grid-cols-3">
        {ABILITIES.map((a) => (
          <button
            key={a}
            type="button"
            aria-pressed={!!asi[a]}
            disabled={scores[a] + amount > 20}
            onClick={() => toggle(a)}
            className={`min-h-11 rounded-md border px-2 py-2 text-sm text-gray-200 disabled:cursor-not-allowed disabled:opacity-50 ${
              asi[a] ? 'border-orange-500 bg-orange-700' : 'border-gray-600 bg-gray-800'
            }`}
          >
            {FIELD_LABELS[a]} {scores[a]}
            {scores[a] + amount > 20 ? ' (at its limit)' : asi[a] ? ` → ${scores[a] + amount}` : ''}
          </button>
        ))}
      </div>
    </div>
  );
}

interface FeatIncreaseFieldsProps {
  increase: FeatIncrease | null;
  scores: Scores;
  epicBoon: boolean;
  onChange: (increase: FeatIncrease | null) => void;
}

/** The ability score increase that some feats give. */
export function FeatIncreaseFields({
  increase,
  scores,
  epicBoon,
  onChange,
}: FeatIncreaseFieldsProps) {
  const limit = epicBoon ? 30 : 20;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Choice
        type="checkbox"
        checked={!!increase}
        onChange={(on) =>
          onChange(
            on
              ? { ability: ABILITIES.find((a) => scores[a] < limit) ?? 'strength', amount: 1 }
              : null,
          )
        }
      >
        This feat raises an ability score
      </Choice>
      {increase && (
        <>
          <select
            aria-label="Ability raised by the feat"
            value={increase.ability}
            onChange={(e) => onChange({ ...increase, ability: e.target.value as Ability })}
            className={`${inputBase} min-h-11`}
          >
            {ABILITIES.map((a) => (
              <option key={a} value={a} disabled={scores[a] + increase.amount > limit}>
                {FIELD_LABELS[a]} ({scores[a]})
              </option>
            ))}
          </select>
          <select
            aria-label="Amount raised by the feat"
            value={increase.amount}
            onChange={(e) => onChange({ ...increase, amount: Number(e.target.value) })}
            className={`${inputBase} min-h-11`}
          >
            <option value={1}>+1</option>
            <option value={2}>+2</option>
          </select>
        </>
      )}
    </div>
  );
}

interface FeatFieldsProps {
  id: string;
  feat: FeatChoice;
  scores: Scores;
  /** Offers to mark the feat as an Epic Boon. */
  offerEpicBoon?: boolean;
  onChange: (feat: FeatChoice) => void;
}

export function FeatFields({ id, feat, scores, offerEpicBoon, onChange }: FeatFieldsProps) {
  const suggest = feat.name === null;
  return (
    <div className="space-y-2">
      <Choice
        type="checkbox"
        checked={suggest}
        onChange={(on) => onChange({ ...feat, name: on ? null : '', increase: null })}
      >
        Suggest some for me
      </Choice>
      {offerEpicBoon && (
        <Choice
          type="checkbox"
          checked={feat.epicBoon}
          onChange={(epicBoon) => onChange({ ...feat, epicBoon })}
        >
          This is an Epic Boon
        </Choice>
      )}
      {suggest ? (
        <p className={`text-sm ${labelText}`}>You choose from the suggestions in the next step.</p>
      ) : (
        <>
          <label htmlFor={`${id}-name`} className={`block text-sm ${labelText}`}>
            {feat.epicBoon ? 'Epic Boon name' : 'Feat name'}
          </label>
          <input
            id={`${id}-name`}
            type="text"
            maxLength={100}
            value={feat.name ?? ''}
            onChange={(e) => onChange({ ...feat, name: e.target.value })}
            className={`${inputBase} min-h-11 w-full`}
          />
          <FeatIncreaseFields
            increase={feat.increase}
            scores={scores}
            epicBoon={feat.epicBoon}
            onChange={(increase) => onChange({ ...feat, increase })}
          />
        </>
      )}
    </div>
  );
}
