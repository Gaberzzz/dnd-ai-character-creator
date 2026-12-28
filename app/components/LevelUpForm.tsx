import { useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import type { CharacterData } from '~/types/character';
import { AsiFields, Choice, FeatFields } from '~/components/AdvancementFields';
import { HIT_DIE_SIZES } from '~/utils/characterUtils';
import {
  allowsEpicBoon,
  averageRoll,
  classesOf,
  classesWithoutHitDie,
  FIELD_LABELS,
  grantsAdvancement,
  hitPointResult,
  KNOWN_CLASSES,
  levelTwentyIncrease,
  MAX_NOTES_LENGTH,
  requirementProblems,
  resolveTarget,
  scoreSteps,
  unreadableFields,
  validateChoices,
  type Advancement,
  type FeatChoice,
  type LevelUpChoices,
} from '~/utils/levelUpRules';
import { inputBase, labelText, subHeadingText } from '~/utils/theme';

interface LevelUpFormProps {
  character: CharacterData;
  choices: LevelUpChoices;
  loading: boolean;
  onChange: (choices: LevelUpChoices) => void;
  onSubmit: () => void;
  /** Shows what is missing from the start, instead of after the first Continue. */
  showProblems?: boolean;
}

const newFeat = (epicBoon = false): FeatChoice => ({ name: '', increase: null, epicBoon });
const OTHER = 'other';

const toNumber = (text: string) => (text.trim() === '' ? null : Number(text));

export default function LevelUpForm({
  character,
  choices,
  loading,
  onChange,
  onSubmit,
  showProblems: showAtStart = false,
}: LevelUpFormProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const [showProblems, setShowProblems] = useState(showAtStart);

  const problems = validateChoices(character, choices);
  const set = (change: Partial<LevelUpChoices>) => onChange({ ...choices, ...change });

  const classes = classesOf(character);
  const target = resolveTarget(character, choices);
  const newClass = choices.target && 'newClass' in choices.target ? choices.target : null;
  const requirements = requirementProblems(character, choices);
  const hp = hitPointResult(character, choices);
  // Known before the roll is typed.
  const hpBonus = hitPointResult(character, { ...choices, hp: { method: 'average' } })?.bonus ?? 0;
  const scores = scoreSteps(character, choices);
  const grants = !!target && grantsAdvancement(target.name, target.level);
  const epicAllowed = !!target && allowsEpicBoon(target.level, choices.edition);
  const twenty = target && levelTwentyIncrease(target.name, target.level, choices.edition);
  const { advancement, dmBonus } = choices;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    if (problems.length === 0) {
      onSubmit();
      return;
    }
    setShowProblems(true);
    formRef.current
      ?.querySelector(`[data-field="${CSS.escape(problems[0].field)}"]`)
      ?.querySelector<HTMLElement>('input:not(:disabled), select, textarea, button:not(:disabled)')
      ?.focus();
  };

  const errors = (field: string) =>
    showProblems &&
    problems
      .filter((p) => p.field === field)
      .map(({ message }) => (
        <p key={message} role="alert" className="mt-2 text-sm font-medium text-red-300">
          {message}
        </p>
      ));

  const section = (title: string, field: string, children: React.ReactNode) => (
    <fieldset data-field={field} className="min-w-0 border-t border-gray-700 pt-4">
      <legend className={`float-left mb-2 w-full font-semibold ${subHeadingText}`}>{title}</legend>
      <div className="clear-both space-y-2">{children}</div>
      {errors(field)}
    </fieldset>
  );

  const advancementOption = (label: string, checked: boolean, value: Advancement) => (
    <Choice
      type="radio"
      name="advancement"
      checked={checked}
      onChange={() => set({ advancement: value })}
    >
      {label}
    </Choice>
  );

  return (
    <form ref={formRef} onSubmit={submit} noValidate className="space-y-5">
      <fieldset disabled={loading} className="min-w-0 space-y-5">
        {section(
          'Rules',
          'edition',
          <div className="flex flex-wrap gap-2">
            {(['2024', '2014'] as const).map((edition) => (
              <Choice
                key={edition}
                type="radio"
                name="edition"
                checked={choices.edition === edition}
                onChange={() => set({ edition })}
              >
                {edition} rules
              </Choice>
            ))}
          </div>,
        )}

        {section(
          'Which class gains the level?',
          'class',
          <>
            <div className="flex flex-wrap gap-2">
              {classes.map((cls, index) => (
                <Choice
                  key={`${index}-${cls.name}`}
                  type="radio"
                  name="class"
                  checked={!newClass && target?.index === index}
                  onChange={() => set({ target: { index }, requirementsWaived: false })}
                >
                  {cls.name} {cls.level} → {cls.level + 1}
                </Choice>
              ))}
              <Choice
                type="radio"
                name="class"
                checked={!!newClass}
                onChange={() => set({ target: { newClass: '' }, requirementsWaived: false })}
              >
                Add a new class
              </Choice>
            </div>
            {newClass && (
              <div className="flex flex-wrap gap-2">
                <select
                  aria-label="New class"
                  value={newClass.other ? OTHER : newClass.newClass}
                  onChange={(e) =>
                    set({
                      target:
                        e.target.value === OTHER
                          ? { newClass: '', other: true }
                          : { newClass: e.target.value },
                      requirementsWaived: false,
                    })
                  }
                  className={`${inputBase} min-h-11`}
                >
                  <option value="">Choose a class</option>
                  {KNOWN_CLASSES.filter(
                    (name) =>
                      !classes.some((c) => c.name.trim().toLowerCase() === name.toLowerCase()),
                  ).map((name) => (
                    <option key={name}>{name}</option>
                  ))}
                  <option value={OTHER}>Other…</option>
                </select>
                {newClass.other && (
                  <input
                    type="text"
                    aria-label="Name of the new class"
                    placeholder="Class name"
                    maxLength={100}
                    value={newClass.newClass}
                    onChange={(e) => set({ target: { newClass: e.target.value, other: true } })}
                    className={`${inputBase} min-h-11 min-w-0 flex-1`}
                  />
                )}
              </div>
            )}
          </>,
        )}

        {classesWithoutHitDie(character, choices).map((name) => {
          const key = name.trim().toLowerCase();
          return (
            <div key={key} data-field={`hitDie:${key}`}>
              <label className={`flex flex-wrap items-center gap-2 text-sm ${labelText}`}>
                <span className="min-w-0 break-words">Hit die of {name}</span>
                <select
                  value={choices.hitDice[key] ?? ''}
                  onChange={(e) =>
                    set({ hitDice: { ...choices.hitDice, [key]: Number(e.target.value) } })
                  }
                  className={`${inputBase} min-h-11`}
                >
                  <option value="" disabled>
                    Choose
                  </option>
                  {HIT_DIE_SIZES.map((die) => (
                    <option key={die} value={die}>
                      d{die}
                    </option>
                  ))}
                </select>
              </label>
              {errors(`hitDie:${key}`)}
            </div>
          );
        })}

        {requirements.unmet.length > 0 && (
          <div
            data-field="requirements"
            className="rounded-md border border-amber-600 bg-amber-900/40 p-3 text-sm text-amber-200"
          >
            <p className="mb-2">
              Multiclass requirements not met: {requirements.unmet.join('; ')}.
            </p>
            <Choice
              type="checkbox"
              checked={choices.requirementsWaived}
              onChange={(requirementsWaived) => set({ requirementsWaived })}
            >
              My DM allows this
            </Choice>
            {errors('requirements')}
          </div>
        )}
        {requirements.unknown.length > 0 && (
          <p className={`text-sm ${labelText}`}>
            The app can&apos;t check the multiclass requirements of{' '}
            {requirements.unknown.join(', ')}.
          </p>
        )}

        {unreadableFields(character).map((field) => (
          <div key={field} data-field={`fix:${field}`}>
            <label className={`flex flex-wrap items-center gap-2 text-sm ${labelText}`}>
              <span>{FIELD_LABELS[field]} (missing on the sheet)</span>
              <input
                type="number"
                inputMode="numeric"
                value={choices.fixes[field] ?? ''}
                onChange={(e) =>
                  set({ fixes: { ...choices.fixes, [field]: toNumber(e.target.value) } })
                }
                className={`${inputBase} min-h-11 w-24`}
              />
            </label>
            {errors(`fix:${field}`)}
          </div>
        ))}

        {section(
          'Hit points',
          'hp',
          <>
            <div className="flex flex-wrap items-center gap-2">
              <Choice
                type="radio"
                name="hp"
                checked={choices.hp.method === 'average'}
                onChange={() => set({ hp: { method: 'average' } })}
              >
                Average{target?.die ? ` (${averageRoll(target.die)})` : ''}
              </Choice>
              <Choice
                type="radio"
                name="hp"
                checked={choices.hp.method === 'roll'}
                onChange={() => set({ hp: { method: 'roll', roll: null } })}
              >
                Rolled
              </Choice>
              {choices.hp.method === 'roll' && (
                <input
                  type="number"
                  inputMode="numeric"
                  aria-label={`Your roll${target?.die ? ` on a d${target.die}` : ''}`}
                  value={choices.hp.roll ?? ''}
                  onChange={(e) => set({ hp: { method: 'roll', roll: toNumber(e.target.value) } })}
                  className={`${inputBase} min-h-11 w-20`}
                />
              )}
            </div>
            <div data-field="hpBonus">
              <label className={`flex flex-wrap items-center gap-2 text-sm ${labelText}`}>
                <span className="min-w-0">Other bonuses, such as Tough</span>
                <input
                  type="number"
                  inputMode="numeric"
                  value={choices.hpBonus ?? hpBonus}
                  onChange={(e) => set({ hpBonus: toNumber(e.target.value) })}
                  className={`${inputBase} min-h-11 w-20`}
                />
              </label>
              {errors('hpBonus')}
            </div>
            <p className={`text-sm ${labelText}`}>
              Your Constitution modifier is added for you.
              {hp && (
                <span className="block text-base font-semibold text-gray-200" aria-live="polite">
                  Maximum hit points: {hp.before} → {hp.after}
                </span>
              )}
            </p>
          </>,
        )}

        {grants &&
          section(
            'Ability scores or feat',
            'advancement',
            <>
              <div className="flex flex-wrap gap-2">
                {advancementOption('Ability scores', advancement?.kind === 'asi', {
                  kind: 'asi',
                  asi: {},
                })}
                {advancementOption(
                  'Feat',
                  advancement?.kind === 'feat' && !advancement.feat.epicBoon,
                  { kind: 'feat', feat: newFeat() },
                )}
                {epicAllowed &&
                  advancementOption(
                    'Epic Boon',
                    advancement?.kind === 'feat' && advancement.feat.epicBoon,
                    { kind: 'feat', feat: newFeat(true) },
                  )}
                {choices.houseRules &&
                  advancementOption('Both ASI and feat', advancement?.kind === 'both', {
                    kind: 'both',
                    asi: {},
                    feat: newFeat(),
                  })}
              </div>
              {advancement && advancement.kind !== 'feat' && (
                <AsiFields
                  id="advancement"
                  asi={advancement.asi}
                  scores={scores.start}
                  onChange={(asi) => set({ advancement: { ...advancement, asi } })}
                />
              )}
              {advancement && advancement.kind !== 'asi' && (
                <FeatFields
                  id="advancement-feat"
                  feat={advancement.feat}
                  scores={scores.afterAsi}
                  offerEpicBoon={epicAllowed && advancement.kind === 'both'}
                  onChange={(feat) => set({ advancement: { ...advancement, feat } })}
                />
              )}
            </>,
          )}

        {twenty && (
          <p className="text-sm text-gray-200">
            {target?.name} 20 also raises{' '}
            {twenty.abilities.map((a) => `${FIELD_LABELS[a]} to ${scores.final[a]}`).join(' and ')}.
          </p>
        )}

        {section(
          'DM house rules',
          'dmBonus',
          <>
            <Choice
              type="checkbox"
              checked={choices.houseRules}
              onChange={(houseRules) => set({ houseRules })}
            >
              Use DM house rules
            </Choice>
            {choices.houseRules && (
              <>
                <p className={`text-sm ${labelText}`}>
                  Bonus from your DM, on top of what the level gives:
                </p>
                <div className="flex flex-wrap gap-2">
                  <Choice
                    type="radio"
                    name="dmBonus"
                    checked={!dmBonus}
                    onChange={() => set({ dmBonus: null })}
                  >
                    No bonus
                  </Choice>
                  <Choice
                    type="radio"
                    name="dmBonus"
                    checked={dmBonus?.kind === 'asi'}
                    onChange={() => set({ dmBonus: { kind: 'asi', asi: {} } })}
                  >
                    Bonus ability scores
                  </Choice>
                  <Choice
                    type="radio"
                    name="dmBonus"
                    checked={dmBonus?.kind === 'feat'}
                    onChange={() => set({ dmBonus: { kind: 'feat', feat: newFeat() } })}
                  >
                    Bonus feat
                  </Choice>
                </div>
                {dmBonus?.kind === 'asi' && (
                  <AsiFields
                    id="dm-bonus"
                    asi={dmBonus.asi}
                    scores={scores.beforeDmBonus}
                    onChange={(asi) => set({ dmBonus: { kind: 'asi', asi } })}
                  />
                )}
                {dmBonus?.kind === 'feat' && (
                  <FeatFields
                    id="dm-bonus-feat"
                    feat={dmBonus.feat}
                    scores={scores.beforeDmBonus}
                    offerEpicBoon={epicAllowed}
                    onChange={(feat) => set({ dmBonus: { kind: 'feat', feat } })}
                  />
                )}
              </>
            )}
          </>,
        )}

        <div data-field="notes" className="border-t border-gray-700 pt-4">
          <label htmlFor="level-up-notes" className={`mb-2 block font-semibold ${subHeadingText}`}>
            Notes for the AI (optional)
          </label>
          <textarea
            id="level-up-notes"
            rows={3}
            maxLength={MAX_NOTES_LENGTH}
            value={choices.notes}
            onChange={(e) => set({ notes: e.target.value })}
            placeholder="Homebrew, story events, spells you want…"
            className={`${inputBase} w-full`}
          />
          {errors('notes')}
        </div>
      </fieldset>

      <button
        type="submit"
        disabled={loading}
        className="flex w-full items-center justify-center gap-2 rounded-md bg-orange-600 px-6 py-3 font-semibold text-white transition-colors hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {loading ? (
          <>
            <span className="h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent" />
            Working on your level-up...
          </>
        ) : (
          <>
            Continue <ArrowRight size={20} />
          </>
        )}
      </button>
    </form>
  );
}
