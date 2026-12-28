import { useRef, useState } from 'react';
import type { CharacterData } from '~/types/character';
import { fillAttackTypes, requestCharacter } from '~/utils/characterRequest';
import {
  pruneChoices,
  validateChoices,
  type Answer,
  type FeatIncrease,
  type LevelUpChoices,
  type QuestionKind,
} from '~/utils/levelUpRules';
import { levelUpStart } from '~/utils/levelUpStart';
import type { ModelId } from '~/utils/models';

export interface LevelUpQuestion {
  kind: QuestionKind;
  question: string;
  options: string[];
  context?: string;
}

interface LevelUpSettings {
  apiKey: string;
  hasServerKey: boolean;
  modelId: ModelId;
}

/**
 * One level-up, from the form through the AI's questions to the review. The character stays as
 * it is until the caller saves `pending`. States: specs/008-guided-level-up/data-model.md
 */
export function useLevelUp({ apiKey, hasServerKey, modelId }: LevelUpSettings) {
  const [character, setCharacter] = useState<CharacterData | null>(null);
  const [choices, setChoices] = useState<LevelUpChoices | null>(null);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [question, setQuestion] = useState<LevelUpQuestion | null>(null);
  /** The leveled character, waiting for the player to apply it. */
  const [pending, setPending] = useState<CharacterData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // The running request, if any. A request that is no longer current must change no state.
  const requestRef = useRef<AbortController | null>(null);

  const stopRequest = () => {
    requestRef.current?.abort();
    requestRef.current = null;
    setLoading(false);
  };

  const reset = (next: CharacterData | null) => {
    stopRequest();
    setCharacter(next);
    setChoices(next && levelUpStart(next).choices);
    setAnswers([]);
    setQuestion(null);
    setPending(null);
    setError(null);
  };

  const changeChoices = (next: LevelUpChoices) => {
    if (character) setChoices(pruneChoices(character, next));
  };

  const send = async (nextAnswers: Answer[]) => {
    if (!character || !choices || loading) return;
    if (!apiKey.trim() && !hasServerKey) {
      setError('Please enter your OpenRouter API key first.');
      return;
    }
    const controller = new AbortController();
    requestRef.current = controller;
    const isStopped = () => requestRef.current !== controller;
    setLoading(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append('existingCharacter', JSON.stringify(character));
      formData.append('choices', JSON.stringify(choices));
      formData.append('answers', JSON.stringify(nextAnswers));
      if (apiKey.trim()) formData.append('apiKey', apiKey.trim());
      formData.append('model', modelId);

      const reply = await requestCharacter(formData, controller.signal);
      if (isStopped()) return;
      setAnswers(nextAnswers);
      if (reply.type === 'clarification') {
        setQuestion({
          kind: reply.kind ?? 'other',
          question: reply.question || 'Choose an option:',
          options: Array.isArray(reply.options) ? reply.options : [],
          context: reply.context,
        });
      } else {
        setQuestion(null);
        setPending(fillAttackTypes(reply as CharacterData, character));
      }
    } catch (e) {
      if (isStopped()) return;
      console.error('Error leveling up:', e);
      setError(e instanceof Error ? e.message : 'Unknown error');
    } finally {
      if (!isStopped()) {
        requestRef.current = null;
        setLoading(false);
      }
    }
  };

  /** Starts the AI step, if the choices are complete. The form shows what is missing. */
  const submit = () => {
    if (character && choices && validateChoices(character, choices).length === 0) void send([]);
  };

  const answerQuestion = (answer: string[], increase?: FeatIncrease | null) => {
    if (!question) return;
    const { kind } = question;
    void send([
      ...answers,
      {
        kind,
        question: question.question,
        answer,
        ...(kind === 'feat' ? { increase: increase ?? null } : {}),
      },
    ]);
  };

  /** Back to the form. The answers go, because they may not fit what the player changes. */
  const back = () => {
    stopRequest();
    setAnswers([]);
    setQuestion(null);
    setPending(null);
    setError(null);
  };

  return {
    character,
    choices,
    changeChoices,
    answers,
    question,
    pending,
    loading,
    error,
    start: (next: CharacterData) => reset(next),
    end: () => reset(null),
    submit,
    answerQuestion,
    back,
  };
}
