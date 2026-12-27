import CharacterSheet from './character-sheet';
import { useCharacterGenerator } from '~/hooks/useCharacterGenerator';
import ApiKeyInput from '~/components/ApiKeyInput';
import ModelSelect from '~/components/ModelSelect';
import LevelUpIndicator from '~/components/LevelUpIndicator';
import ClarificationPanel from '~/components/ClarificationPanel';
import PromptInput from '~/components/PromptInput';
import StorageNotice from '~/components/StorageNotice';
import { btnSecondary } from '~/utils/theme';
import { useLoaderData } from 'react-router';
import { hasServerApiKey } from '~/utils/serverKey.server';

// Tells the page only whether a server key exists, never the key itself.
export function loader() {
  return { hasServerKey: hasServerApiKey() };
}

export default function CharacterGenerator() {
  const { hasServerKey } = useLoaderData<typeof loader>();
  const {
    prompt,
    setPrompt,
    characterData,
    loading,
    showApiKey,
    setShowApiKey,
    showSheet,
    setShowSheet,
    closeSheet,
    commitCharacter,
    storageProblem,
    dismissStorageProblem,
    fileInputRef,
    finalApiKey,
    setApiKey,
    modelId,
    setModelId,
    levelUpBaseCharacter,
    clarification,
    clarificationText,
    setClarificationText,
    generateCharacterData,
    importFromJSON,
    handleCancelLevelUp,
    startLevelUp,
  } = useCharacterGenerator(hasServerKey);

  const notice = <StorageNotice problem={storageProblem} onDismiss={dismissStorageProblem} />;

  // Show character sheet view when data is generated
  if (showSheet && characterData) {
    return (
      <>
        {notice}
        <CharacterSheet
          character={characterData}
          onBack={closeSheet}
          onLevelUp={startLevelUp}
          onCommit={commitCharacter}
        />
      </>
    );
  }

  return (
    <div className="max-w-4xl mx-auto p-3 sm:p-6 bg-gradient-to-br from-gray-950 to-gray-900 min-h-screen">
      {notice}
      <div className="bg-gray-900 rounded-lg shadow-lg border border-orange-500 p-4 sm:p-8 mb-6">
        <h1 className="text-3xl sm:text-4xl font-bold text-orange-400 mb-2">
          D&D Character Generator
        </h1>
        <p className="text-gray-300 mb-6 sm:mb-8">
          Generate your next character with AI, then view and customize it in an interactive D&D
          Beyond-style sheet.
        </p>

        {characterData && !levelUpBaseCharacter && (
          <button
            onClick={() => setShowSheet(true)}
            className={`${btnSecondary} mb-6 max-w-full break-words text-left`}
          >
            Reopen {characterData.characterName}
          </button>
        )}

        <div className="mb-6 flex flex-wrap items-start gap-4">
          <ModelSelect value={modelId} onChange={setModelId} disabled={loading} />
          <ApiKeyInput
            apiKey={finalApiKey}
            showApiKey={showApiKey}
            optional={hasServerKey}
            onApiKeyChange={setApiKey}
            onToggleVisibility={() => setShowApiKey(!showApiKey)}
          />
        </div>

        {levelUpBaseCharacter && (
          <LevelUpIndicator
            characterName={levelUpBaseCharacter.characterName}
            onCancel={handleCancelLevelUp}
          />
        )}

        {clarification && (
          <ClarificationPanel
            clarification={clarification}
            clarificationText={clarificationText}
            loading={loading}
            onOptionSelect={(opt) => generateCharacterData(prompt, opt)}
            onTextChange={setClarificationText}
            onSubmit={() => {
              const answer = clarificationText.trim();
              if (answer) {
                generateCharacterData(prompt, answer);
                setClarificationText('');
              }
            }}
          />
        )}

        <PromptInput
          prompt={prompt}
          isLevelUp={!!levelUpBaseCharacter}
          loading={loading}
          hasClarification={!!clarification}
          fileInputRef={fileInputRef}
          onPromptChange={setPrompt}
          onGenerate={() => generateCharacterData(prompt)}
          onImport={importFromJSON}
        />
      </div>
    </div>
  );
}
