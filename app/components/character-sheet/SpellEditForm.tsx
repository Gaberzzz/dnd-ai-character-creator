import { X } from 'lucide-react';
import type { CharacterData } from '~/types/character';
import {
  cardBgAlt,
  cardBorder,
  checkboxAccent,
  inputAccent,
  inputBase,
  labelText,
  touchTarget,
} from '~/utils/theme';

type Spell = CharacterData['spells'][number];

interface SpellEditFormProps {
  spell: Spell;
  /** Cantrips have no level to choose, and their upcast text means something else. */
  isCantrip?: boolean;
  onChange: (change: Partial<Spell>) => void;
  onDelete: () => void;
}

const TEXT_FIELDS = [
  { key: 'castingTime', label: 'Casting time', placeholder: '1 action' },
  { key: 'range', label: 'Range', placeholder: '60 feet' },
  { key: 'duration', label: 'Duration', placeholder: 'Instantaneous' },
  { key: 'damage', label: 'Damage', placeholder: '2d6 fire' },
  { key: 'saveDC', label: 'Save DC', placeholder: 'DEX 15' },
  { key: 'components', label: 'Components', placeholder: 'V, S, M' },
] as const;

/** Edit mode for one spell or cantrip. */
export default function SpellEditForm({
  spell,
  isCantrip = false,
  onChange,
  onDelete,
}: SpellEditFormProps) {
  const fieldLabel = `block text-xs mb-0.5 ${labelText}`;

  return (
    <div className={`${cardBgAlt} ${cardBorder} rounded-lg p-3 sm:p-4 space-y-2`}>
      <div className="flex items-end gap-2">
        <label className="flex-1 min-w-0">
          <span className={fieldLabel}>Name</span>
          <input
            type="text"
            value={spell.name}
            onChange={(e) => onChange({ name: e.target.value })}
            className={`w-full font-bold ${inputAccent}`}
          />
        </label>
        <button
          onClick={onDelete}
          aria-label={`Delete ${spell.name}`}
          className={`inline-flex items-center justify-center p-1 text-red-400 hover:text-red-300 ${touchTarget}`}
        >
          <X size={16} />
        </button>
      </div>
      <div className="grid grid-cols-1 min-[24rem]:grid-cols-2 gap-2 text-xs">
        {!isCantrip && (
          <label className="min-w-0">
            <span className={fieldLabel}>Level</span>
            <select
              value={spell.level}
              onChange={(e) => onChange({ level: e.target.value })}
              className={`w-full ${inputBase}`}
            >
              {Array.from({ length: 10 }, (_, i) => (
                <option key={i} value={i.toString()}>
                  Level {i}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="min-w-0">
          <span className={fieldLabel}>School</span>
          <input
            type="text"
            value={spell.school}
            onChange={(e) => onChange({ school: e.target.value })}
            className={`w-full ${inputBase}`}
          />
        </label>
        {TEXT_FIELDS.map(({ key, label, placeholder }) => (
          <label key={key} className="min-w-0">
            <span className={fieldLabel}>{label}</span>
            <input
              type="text"
              value={spell[key] || ''}
              onChange={(e) => onChange({ [key]: e.target.value })}
              placeholder={placeholder}
              className={`w-full ${inputBase}`}
            />
          </label>
        ))}
      </div>
      <div className="flex flex-wrap gap-x-4">
        {(['concentration', 'ritual'] as const).map((key) => (
          <label key={key} className={`flex items-center gap-2 cursor-pointer ${touchTarget}`}>
            <input
              type="checkbox"
              checked={spell[key] || false}
              onChange={(e) => onChange({ [key]: e.target.checked })}
              className={checkboxAccent}
            />
            <span className={`text-xs capitalize ${labelText}`}>{key}</span>
          </label>
        ))}
      </div>
      <label className="block">
        <span className={fieldLabel}>Description</span>
        <textarea
          value={spell.description}
          onChange={(e) => onChange({ description: e.target.value })}
          className={`w-full text-xs min-h-20 ${inputBase}`}
        />
      </label>
      <label className="block">
        <span className={fieldLabel}>
          {isCantrip ? 'Cantrip scaling (5th, 11th and 17th level)' : 'At higher levels'}
        </span>
        <textarea
          value={spell.higherLevels || ''}
          onChange={(e) => onChange({ higherLevels: e.target.value })}
          className={`w-full text-xs min-h-12 ${inputBase}`}
        />
      </label>
    </div>
  );
}
