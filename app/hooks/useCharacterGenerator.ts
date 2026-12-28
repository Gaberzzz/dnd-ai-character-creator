import { useCallback, useEffect, useState, useRef } from 'react';
import type { CharacterData } from '~/types/character';
import { useLevelUp } from '~/hooks/useLevelUp';
import { convertLegacyFeatures, fillAttackTypes, requestCharacter } from '~/utils/characterRequest';
import {
  parseCharacter,
  readLastCharacter,
  writeLastCharacter,
  writeLastView,
} from '~/utils/characterStore';
import { DEFAULT_MODEL_ID, type ModelId } from '~/utils/models';

const browserStorage = () => window.localStorage;

export type StorageProblem = 'unreadable' | 'unsaved';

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

  const levelUp = useLevelUp({ apiKey: finalApiKey, hasServerKey, modelId });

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

  /** Returns to the sheet, with the character as it was when the level-up started. */
  const cancelLevelUp = () => {
    levelUp.end();
    setShowSheet(true);
  };

  const startLevelUp = (character: CharacterData) => {
    stopRequest();
    setModelId(DEFAULT_MODEL_ID);
    levelUp.start(character);
    // Cancelling reopens the sheet with this character, so keep the edits made on it.
    setCharacterData(character);
    closeSheet();
  };

  /** Saves the reviewed character and opens it. */
  const applyLevelUp = () => {
    if (!levelUp.pending) return;
    commitCharacter(levelUp.pending);
    levelUp.end();
    setPrompt('');
    setShowSheet(true);
  };

  const generateCharacterData = async (userPrompt: string) => {
    if (!finalApiKey.trim() && !hasServerKey) {
      alert('Please enter your OpenRouter API key first');
      return;
    }

    const controller = new AbortController();
    requestRef.current = controller;
    const isStopped = () => requestRef.current !== controller;
    setLoading(true);

    try {
      const formData = new FormData();
      // The server holds the instructions; send only the player's own words.
      formData.append('prompt', userPrompt.trim());
      if (finalApiKey.trim()) formData.append('apiKey', finalApiKey.trim());
      formData.append('model', modelId);

      const characterJson = await requestCharacter(formData, controller.signal);
      if (isStopped()) return;

      // Backward compatibility: convert old featuresAndTraits text to structured features
      convertLegacyFeatures(characterJson);
      commitCharacter(fillAttackTypes(characterJson) as CharacterData);
      setShowSheet(true);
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
    levelUp,
    generateCharacterData,
    importFromJSON,
    startLevelUp,
    cancelLevelUp,
    applyLevelUp,
  };
}
