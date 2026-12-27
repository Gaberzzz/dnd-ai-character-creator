import type { CharacterData, CharacterChangeHandler } from '~/types/character';
import { cardAlt, headingText, subHeadingText, inputAccent, inputBase } from '~/utils/theme';

interface InventoryTabProps {
  character: CharacterData;
  isEditing: boolean;
  handleCharacterChange: CharacterChangeHandler;
}

const COINS = [
  { label: 'CP', key: 'cp' as const },
  { label: 'SP', key: 'sp' as const },
  { label: 'EP', key: 'ep' as const },
  { label: 'GP', key: 'gp' as const },
  { label: 'PP', key: 'pp' as const },
];

const ATTUNEMENT_LIMIT = 3;

export default function InventoryTab({
  character,
  isEditing,
  handleCharacterChange,
}: InventoryTabProps) {
  const attuned = character.attunedItems ?? [];
  const attunedNames = attuned.filter((name) => name.trim());
  // Three items is the usual limit. Artificers can go past it, so a full list gets one more line.
  const attunedLines = Math.max(
    ATTUNEMENT_LIMIT,
    attuned.length + (attunedNames.length === attuned.length ? 1 : 0),
  );

  const setAttunedItem = (index: number, name: string) =>
    handleCharacterChange(
      'attunedItems',
      Array.from({ length: Math.max(attuned.length, index + 1) }, (_, i) =>
        i === index ? name : (attuned[i] ?? ''),
      ),
    );

  return (
    <div className="space-y-4">
      <h3 className={`text-lg font-bold ${headingText}`}>Inventory & Currency</h3>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(6rem,1fr))] xl:grid-cols-5 gap-3">
        {COINS.map((coin) => (
          <div key={coin.label} className={`${cardAlt} text-center`}>
            <div className={`text-xs font-medium mb-1 ${headingText}`}>{coin.label}</div>
            {isEditing ? (
              <input
                type="text"
                inputMode="numeric"
                aria-label={coin.label}
                value={character[coin.key]}
                onChange={(e) => handleCharacterChange(coin.key, e.target.value)}
                className={`w-full text-lg font-bold text-center ${inputAccent}`}
              />
            ) : (
              <div className={`text-lg font-bold ${subHeadingText}`}>{character[coin.key]}</div>
            )}
          </div>
        ))}
      </div>
      <div className={cardAlt}>
        <h4 className={`font-bold mb-2 ${headingText}`}>Equipment</h4>
        {isEditing ? (
          <textarea
            aria-label="Equipment"
            value={character.equipment}
            onChange={(e) => handleCharacterChange('equipment', e.target.value)}
            className={`w-full text-sm min-h-20 ${inputBase}`}
          />
        ) : (
          <p className="text-sm text-gray-300 break-words">{character.equipment}</p>
        )}
      </div>
      {(isEditing || attunedNames.length > 0) && (
        <div className={cardAlt}>
          <h4 className={`font-bold mb-2 ${headingText}`}>Attuned Items</h4>
          {isEditing ? (
            <div className="space-y-2">
              {Array.from({ length: attunedLines }, (_, i) => (
                <input
                  key={i}
                  type="text"
                  aria-label={`Attuned item ${i + 1}`}
                  value={attuned[i] ?? ''}
                  onChange={(e) => setAttunedItem(i, e.target.value)}
                  className={`w-full text-sm ${inputBase}`}
                />
              ))}
            </div>
          ) : (
            <ul className="text-sm text-gray-300 space-y-1">
              {attunedNames.map((name, i) => (
                <li key={i} className="break-words">
                  {name}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
