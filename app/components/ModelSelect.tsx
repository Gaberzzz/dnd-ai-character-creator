import { MODEL_OPTIONS, findModelOption, type ModelId } from '~/utils/models';

interface ModelSelectProps {
  value: ModelId;
  onChange: (id: ModelId) => void;
  disabled?: boolean;
}

export default function ModelSelect({ value, onChange, disabled = false }: ModelSelectProps) {
  return (
    <div>
      <label htmlFor="model-select" className="block text-sm font-medium text-orange-300 mb-2">
        Model:
      </label>
      <select
        id="model-select"
        value={value}
        disabled={disabled}
        onChange={(e) => {
          const option = findModelOption(e.target.value);
          if (option) onChange(option.id);
        }}
        className="max-w-full p-3 border border-orange-500 rounded-md bg-gray-800 text-orange-300 focus:ring-2 focus:ring-orange-400 disabled:opacity-60"
      >
        {MODEL_OPTIONS.map((option) => (
          <option key={option.id} value={option.id}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}
