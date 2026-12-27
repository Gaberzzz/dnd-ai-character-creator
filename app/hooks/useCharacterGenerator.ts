import { useCallback, useEffect, useState, useRef } from 'react';
import type { CharacterData, Feature } from '~/types/character';
import { getSpellAttackType, hasVariableDamage } from '~/utils/spellAttackConfig';
import {
  parseCharacter,
  readLastCharacter,
  writeLastCharacter,
  writeLastView,
} from '~/utils/characterStore';
import { buildLevelUpUserMessage } from '~/utils/characterPrompt';
import { levelUpStart } from '~/utils/levelUpStart';
import { DEFAULT_MODEL_ID, type ModelId } from '~/utils/models';

const browserStorage = () => window.localStorage;

export type StorageProblem = 'unreadable' | 'unsaved';

export interface ClarificationState {
  question: string;
  options: string[];
  context?: string;
}

type Spell = CharacterData['spells'][number];

/** The AI's parsed JSON reply: a character, or a clarification question. Fields are unchecked. */
type AiReply = Partial<CharacterData> & {
  type?: string;
  question?: string;
  options?: unknown;
  context?: string;
};

function processSpellAttackTypes<T extends Pick<Spell, 'name' | 'attackType' | 'altDamage'>>(
  spells: T[],
): T[] {
  return spells.map((spell) => {
    const spellConfig = getSpellAttackType(spell.name);
    return {
      ...spell,
      attackType: spellConfig.attackType,
      altDamage: hasVariableDamage(spell.name)
        ? spellConfig.variableDamage
          ? `1d${spellConfig.variableDamage[1]?.diceSides}`
          : undefined
        : undefined,
    };
  });
}

function convertLegacyFeatures(characterJson: AiReply): void {
  if (!characterJson.features || characterJson.features.length === 0) {
    characterJson.features = [];
    if (characterJson.featuresAndTraits && characterJson.featuresAndTraits.trim()) {
      const featureTexts = characterJson.featuresAndTraits
        .split(/\n|;|\|(?=[A-Z])/)
        .filter((f: string) => f.trim().length > 0);

      const features: Feature[] = [];
      featureTexts.forEach((text: string) => {
        const trimmed = text.trim();
        if (trimmed) {
          features.push({
            name: trimmed.substring(
              0,
              Math.min(50, trimmed.indexOf(':') > 0 ? trimmed.indexOf(':') : trimmed.length),
            ),
            description: trimmed,
            category: 'custom',
          });
        }
      });
      characterJson.features = features;
    }
  }
}

function parseApiResponse(content: string): AiReply {
  const jsonMatch = content?.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error('No valid JSON found in response');
  }
  try {
    return JSON.parse(jsonMatch[0]);
  } catch {
    throw new Error('Invalid JSON in response');
  }
}

export function useCharacterGenerator(hasServerKey = false) {
  const [prompt, setPrompt] = useState('');
  const [characterData, setCharacterData] = useState<CharacterData | null>(null);
  const [loading, setLoading] = useState(false);
  const [apiKey, setApiKey] = useState('');
  const [showApiKey, setShowApiKey] = useState(false);
  // Not saved anywhere, so every visit starts on the default model.
  const [modelId, setModelId] = useState<ModelId>(DEFAULT_MODEL_ID);
  const [showSheet, setShowSheet] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  // The key comes only from what the user types. Never put a key in source code.
  // When blank, the server uses its own OPENROUTER_API_KEY, if one is set.
  const finalApiKey = apiKey;

  const [levelUpBaseCharacter, setLevelUpBaseCharacter] = useState<CharacterData | null>(null);
  const [levelUpMessages, setLevelUpMessages] = useState<
    Array<{ role: 'user' | 'assistant'; content: string }>
  >([]);
  const [clarification, setClarification] = useState<ClarificationState | null>(null);
  const [clarificationText, setClarificationText] = useState('');

  const [storageProblem, setStorageProblem] = useState<StorageProblem | null>(null);
  const reportedUnsaved = useRef(false);

  /** Keeps this character, here and in the browser. Unsaved edits are not passed in. */
  const commitCharacter = useCallback((character: CharacterData) => {
    setCharacterData(character);
    if (!writeLastCharacter(browserStorage, character) && !reportedUnsaved.current) {
      reportedUnsaved.current = true;
      setStorageProblem('unsaved');
    }
  }, []);

  const closeSheet = () => {
    setShowSheet(false);
    writeLastView(browserStorage, 'generator');
    window.scrollTo(0, 0);
  };

  // Runs after the first render, which must match the server's.
  useEffect(() => {
    const stored = readLastCharacter(browserStorage);
    if (stored.status === 'unreadable') setStorageProblem('unreadable');
    if (stored.status !== 'found') return;
    setCharacterData(stored.character);
    if (stored.view === 'sheet') {
      // Set back to 'sheet' below once the sheet has rendered. If this character breaks the
      // sheet, the next reload opens the generator instead of failing again.
      writeLastView(browserStorage, 'generator');
      setShowSheet(true);
    }
  }, []);

  useEffect(() => {
    if (!showSheet) return;
    writeLastView(browserStorage, 'sheet');
    window.scrollTo(0, 0);
  }, [showSheet]);

  // The running request, if any. A request that is no longer current must change no state.
  const requestRef = useRef<AbortController | null>(null);

  /** Stops the running request. Its reply, if one still arrives, is ignored. */
  const stopRequest = () => {
    requestRef.current?.abort();
    requestRef.current = null;
    setLoading(false);
  };

  const endLevelUp = () => {
    setLevelUpBaseCharacter(null);
    setLevelUpMessages([]);
    setClarification(null);
    setClarificationText('');
    setPrompt('');
  };

  /** Returns to the sheet, with the character as it was when the level-up started. */
  const handleCancelLevelUp = () => {
    stopRequest();
    endLevelUp();
    setShowSheet(true);
  };

  const startLevelUp = (character: CharacterData) => {
    const start = levelUpStart(character);
    setPrompt(start.prompt);
    setModelId(start.modelId);
    setLevelUpBaseCharacter(character);
    // Cancelling reopens the sheet with this character, so keep the edits made on it.
    setCharacterData(character);
    setLevelUpMessages([]);
    setClarification(null);
    setClarificationText('');
    closeSheet();
  };

  const generateCharacterData = async (userPrompt: string, clarificationAnswer?: string) => {
    if (!finalApiKey.trim() && !hasServerKey) {
      alert('Please enter your OpenRouter API key first');
      return;
    }

    const controller = new AbortController();
    requestRef.current = controller;
    const isStopped = () => requestRef.current !== controller;
    setLoading(true);
    if (clarification) setClarification(null);

    try {
      const formData = new FormData();
      const isLevelUp = !!levelUpBaseCharacter;

      if (isLevelUp) {
        const existingCharStr = JSON.stringify(levelUpBaseCharacter);
        formData.append('prompt', userPrompt.trim());
        formData.append('existingCharacter', existingCharStr);
        if (clarificationAnswer !== undefined) {
          const nextMessages = [
            ...levelUpMessages,
            { role: 'user' as const, content: `User chose: ${clarificationAnswer}` },
          ];
          formData.append('messages', JSON.stringify(nextMessages));
          setLevelUpMessages(nextMessages);
        }
      } else {
        // The server holds the instructions; send only the player's own words.
        formData.append('prompt', userPrompt.trim());
      }

      if (finalApiKey.trim()) formData.append('apiKey', finalApiKey.trim());
      formData.append('model', modelId);

      const response = await fetch('/api/character', {
        method: 'POST',
        body: formData,
        signal: controller.signal,
      });

      if (!response.ok) {
        let details = '';
        try {
          const errBody = await response.json();
          details = errBody.details ?? errBody.error ?? JSON.stringify(errBody);
        } catch {
          details = await response.text().catch(() => String(response.status));
        }
        throw new Error(`API request failed: ${response.status}. ${details}`);
      }

      const data = await response.json();
      if (isStopped()) return;
      const content = data.choices[0].message.content;

      console.log('AI Response:', content?.substring?.(0, 300));

      const characterJson = parseApiResponse(content);

      // Level-up clarification: show question and options, then wait for user answer
      if (characterJson.type === 'clarification' && isLevelUp && levelUpBaseCharacter) {
        const firstUserMessage = buildLevelUpUserMessage(levelUpBaseCharacter, userPrompt.trim());
        setLevelUpMessages((prev) =>
          // Without an answer, this request started a new conversation.
          prev.length === 0 || clarificationAnswer === undefined
            ? [
                { role: 'user', content: firstUserMessage },
                { role: 'assistant', content: content },
              ]
            : [...prev, { role: 'assistant', content: content }],
        );
        setClarification({
          question: characterJson.question || 'Choose an option:',
          options: Array.isArray(characterJson.options) ? characterJson.options : [],
          context: characterJson.context,
        });
        return;
      }

      // Backward compatibility: convert old featuresAndTraits text to structured features
      convertLegacyFeatures(characterJson);

      // Process cantrips and spells to add attackType and altDamage fields
      if (characterJson.cantrips && Array.isArray(characterJson.cantrips)) {
        characterJson.cantrips = processSpellAttackTypes(characterJson.cantrips);
      }

      if (characterJson.spells && Array.isArray(characterJson.spells)) {
        characterJson.spells = processSpellAttackTypes(characterJson.spells);
      }

      commitCharacter(characterJson as CharacterData);
      setShowSheet(true);
      if (isLevelUp) endLevelUp();
    } catch (error) {
      if (isStopped()) return;
      console.error('Error generating character:', error);
      alert(
        `Error generating character: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
    } finally {
      if (!isStopped()) {
        requestRef.current = null;
        setLoading(false);
      }
    }
  };

  const importFromJSON = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const parsed = parseCharacter(JSON.parse(e.target?.result as string));
        if (!parsed.ok) throw new Error(parsed.reason);
        stopRequest();
        if (levelUpBaseCharacter) endLevelUp();
        commitCharacter(parsed.character);
        setShowSheet(true);
        alert(`Successfully imported character: ${parsed.character.characterName}`);
      } catch (error) {
        console.error('Error importing JSON:', error);
        alert(
          `Failed to import character data: ${error instanceof Error ? error.message : 'Invalid JSON file'}`,
        );
      }
    };
    reader.readAsText(file);

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return {
    prompt,
    setPrompt,
    characterData,
    loading,
    apiKey,
    modelId,
    setModelId,
    setApiKey,
    showApiKey,
    setShowApiKey,
    showSheet,
    setShowSheet,
    closeSheet,
    commitCharacter,
    storageProblem,
    dismissStorageProblem: () => setStorageProblem(null),
    fileInputRef,
    finalApiKey,
    levelUpBaseCharacter,
    clarification,
    clarificationText,
    setClarificationText,
    generateCharacterData,
    importFromJSON,
    handleCancelLevelUp,
    startLevelUp,
  };
}
