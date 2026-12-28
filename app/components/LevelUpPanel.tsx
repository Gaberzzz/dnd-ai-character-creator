import ClarificationPanel from '~/components/ClarificationPanel';
import LevelUpForm from '~/components/LevelUpForm';
import LevelUpReview from '~/components/LevelUpReview';
import type { useLevelUp } from '~/hooks/useLevelUp';
import { resolveChoices, scoreSteps } from '~/utils/levelUpRules';

interface LevelUpPanelProps {
  levelUp: ReturnType<typeof useLevelUp>;
  onApply: () => void;
  onCancel: () => void;
}

/** The current step of a level-up: the form, a question or the review. */
export default function LevelUpPanel({ levelUp, onApply, onCancel }: LevelUpPanelProps) {
  const { character, choices, question, pending, answers, loading, error } = levelUp;
  if (!character || !choices) return null;

  const step = () => {
    if (pending) {
      return (
        <LevelUpReview
          before={character}
          after={pending}
          onApply={onApply}
          onBack={levelUp.back}
          onCancel={onCancel}
        />
      );
    }
    if (question) {
      const { choices: resolved, openFeats } = resolveChoices(character, choices, answers);
      const scores = scoreSteps(character, resolved);
      const { advancement } = resolved;
      const isOwnFeat =
        !!advancement && advancement.kind !== 'asi' && advancement.feat.name === null;
      return (
        <ClarificationPanel
          key={answers.length}
          question={question}
          loading={loading}
          scores={isOwnFeat ? scores.afterAsi : scores.beforeDmBonus}
          epicBoon={!!openFeats[0]?.epicBoon}
          onAnswer={levelUp.answerQuestion}
          onBack={levelUp.back}
        />
      );
    }
    return (
      <LevelUpForm
        character={character}
        choices={choices}
        loading={loading}
        onChange={levelUp.changeChoices}
        onSubmit={levelUp.submit}
      />
    );
  };

  return (
    <div className="space-y-4">
      {error && (
        <p
          role="alert"
          className="rounded-md border border-red-700 bg-red-950 p-3 text-sm break-words text-red-200"
        >
          {error}
        </p>
      )}
      {step()}
    </div>
  );
}
