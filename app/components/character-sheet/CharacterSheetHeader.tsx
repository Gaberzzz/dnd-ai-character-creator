import { useState, useEffect } from 'react';
import { ArrowUp, Download, Edit2, Save, X, Upload, Moon } from 'lucide-react';
import SheetMenu from '~/components/character-sheet/SheetMenu';
import type { CharacterData, CharacterChangeHandler } from '~/types/character';
import {
  getClassDisplayText,
  parseClassDisplayString,
  calculateTotalLevel,
} from '~/utils/characterUtils';
import {
  headingText,
  subHeadingText,
  labelText,
  inputBase,
  inputAccent,
  btnPrimary,
  btnSecondary,
} from '~/utils/theme';

interface CharacterSheetHeaderProps {
  character: CharacterData;
  isEditing: boolean;
  startEditing: () => void;
  saveEditing: () => void;
  cancelEditing: () => void;
  setCharacter: (c: CharacterData) => void;
  pdfVersion: '2024' | 'original';
  setPdfVersion: (v: '2024' | 'original') => void;
  onBack?: () => void;
  onLevelUp?: () => void;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  exportToPDF: () => void;
  exportToJSON: () => void;
  importFromJSON: (event: React.ChangeEvent<HTMLInputElement>) => void;
  handleCharacterChange: CharacterChangeHandler;
  handleLongRest: () => void;
}

export default function CharacterSheetHeader({
  character,
  isEditing,
  startEditing,
  saveEditing,
  cancelEditing,
  setCharacter,
  pdfVersion,
  setPdfVersion,
  onBack,
  onLevelUp,
  fileInputRef,
  exportToPDF,
  exportToJSON,
  importFromJSON,
  handleCharacterChange,
  handleLongRest,
}: CharacterSheetHeaderProps) {
  const [classInputText, setClassInputText] = useState(() => getClassDisplayText(character));

  useEffect(() => {
    if (isEditing) {
      setClassInputText(getClassDisplayText(character));
    }
  }, [isEditing]);

  const atMaxLevel = calculateTotalLevel(character) >= 20;

  return (
    <div className="min-w-0">
      <div className="flex max-sm:flex-wrap items-center gap-2">
        {isEditing ? (
          <input
            type="text"
            value={character.characterName}
            onChange={(e) => handleCharacterChange('characterName', e.target.value)}
            className={`text-3xl font-bold mb-1 w-full ${inputAccent}`}
            aria-label="Character Name"
            placeholder="Character Name"
          />
        ) : (
          <h1
            className={`text-2xl sm:text-3xl font-bold mb-1 min-w-0 break-words max-sm:w-full ${headingText}`}
          >
            {character.characterName}
          </h1>
        )}

        <button
          onClick={handleLongRest}
          className={`${btnSecondary} flex-shrink-0 whitespace-nowrap`}
          title="Long Rest: restore HP, hit dice, spell slots and sorcery points, remove temp HP, end concentration, and lower exhaustion by one"
        >
          <Moon size={16} className="inline mr-1" />
          Long Rest
        </button>
        {!isEditing && (
          <SheetMenu
            onEdit={startEditing}
            onLevelUp={onLevelUp}
            atMaxLevel={atMaxLevel}
            pdfVersion={pdfVersion}
            setPdfVersion={setPdfVersion}
            onExportPdf={exportToPDF}
            onExportJson={exportToJSON}
            onImportJson={() => fileInputRef.current?.click()}
            onBack={onBack}
          />
        )}
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          onChange={importFromJSON}
          className="hidden"
        />
      </div>

      {isEditing ? (
        <div className="space-y-2">
          <div className="flex gap-2 flex-wrap text-sm mt-2">
            {(['race', 'background'] as const).map((field) => (
              <div key={field} className="flex-1 min-w-48">
                <label htmlFor={`header-${field}`} className={`text-xs block mb-1 ${labelText}`}>
                  {field.charAt(0).toUpperCase() + field.slice(1)}
                </label>
                <input
                  id={`header-${field}`}
                  type="text"
                  value={character[field]}
                  onChange={(e) => handleCharacterChange(field, e.target.value)}
                  className={`w-full text-sm font-medium ${inputBase}`}
                  placeholder={field.charAt(0).toUpperCase() + field.slice(1)}
                />
              </div>
            ))}
            <div className="flex-1 min-w-48">
              <label htmlFor="header-class" className={`text-xs block mb-1 ${labelText}`}>
                Class
              </label>
              <input
                id="header-class"
                type="text"
                value={classInputText}
                onChange={(e) => setClassInputText(e.target.value)}
                onBlur={() => {
                  const parsed = parseClassDisplayString(classInputText);
                  if (parsed.length === 0) {
                    setCharacter({
                      ...character,
                      classes: [
                        {
                          name: '',
                          subclass: '',
                          level: 1,
                          description: character.classes?.[0]?.description ?? '',
                        },
                      ],
                    });
                  } else {
                    setCharacter({
                      ...character,
                      classes: parsed.map((p, i) => ({
                        ...p,
                        description: character.classes?.[i]?.description ?? '',
                      })),
                    });
                  }
                }}
                className={`w-full text-sm font-medium ${inputBase}`}
                placeholder="e.g. Fighter 3 or Wizard (Evocation) 2 / Fighter 1"
              />
            </div>
          </div>
          <div className={`text-xs ${labelText}`}>Level {calculateTotalLevel(character)}</div>
        </div>
      ) : (
        <div className={`text-sm max-sm:mt-2 ${labelText}`}>
          <span className={`font-medium ${subHeadingText}`}>{character.race}</span>
          {' • '}
          <span className={`font-medium ${subHeadingText}`}>{getClassDisplayText(character)}</span>
          {' • '}
          <span>Level {calculateTotalLevel(character)}</span>
          {' • '}
          <span>{character.background}</span>
        </div>
      )}

      {/* Action Buttons */}
      <div
        className={`flex flex-wrap items-center gap-2 mt-2 ${isEditing ? 'max-xl:hidden' : 'max-sm:hidden'}`}
      >
        {isEditing ? (
          <>
            <button onClick={saveEditing} className={btnPrimary}>
              <Save size={16} className="inline mr-1" />
              Save
            </button>
            <button onClick={cancelEditing} className={btnSecondary}>
              Cancel
            </button>
          </>
        ) : (
          <>
            <button onClick={startEditing} className={btnPrimary}>
              <Edit2 size={16} className="inline mr-1" />
              Edit
            </button>
            {onLevelUp && (
              <button
                onClick={onLevelUp}
                disabled={atMaxLevel}
                className={`${btnSecondary} disabled:opacity-50 disabled:cursor-not-allowed`}
              >
                <ArrowUp size={16} className="inline mr-1" />
                Level Up
              </button>
            )}
            {onLevelUp && atMaxLevel && (
              <span className={`text-sm ${labelText}`}>Maximum level reached</span>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="PDF edition"
                value={pdfVersion}
                onChange={(e) => setPdfVersion(e.target.value as '2024' | 'original')}
                className={`px-3 py-2 rounded-md text-sm font-medium ${inputBase}`}
              >
                <option value="2024">2024 Edition (Default)</option>
                <option value="original">Original Edition</option>
              </select>
              <button onClick={exportToPDF} className={btnSecondary}>
                <Download size={16} className="inline mr-1" />
                PDF
              </button>
              <button
                onClick={exportToJSON}
                aria-label="Export JSON"
                title="Export JSON"
                className={btnSecondary}
              >
                <Download size={16} className="inline mr-1" />
                JSON
              </button>
              <button
                onClick={() => fileInputRef.current?.click()}
                aria-label="Import JSON"
                title="Import JSON"
                className={btnSecondary}
              >
                <Upload size={16} className="inline mr-1" />
                JSON
              </button>
            </div>
            {onBack && (
              <button onClick={onBack} className={`${btnSecondary} ml-auto`}>
                <X size={16} className="inline mr-1" />
                Back
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
