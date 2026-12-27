import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

interface ApiKeyInputProps {
  apiKey: string;
  showApiKey: boolean;
  /**
   * True when the server has its own key, so this field can be left blank.
   * The field then starts hidden behind a button.
   */
  optional?: boolean;
  onApiKeyChange: (value: string) => void;
  onToggleVisibility: () => void;
}

export default function ApiKeyInput({
  apiKey,
  showApiKey,
  optional = false,
  onApiKeyChange,
  onToggleVisibility,
}: ApiKeyInputProps) {
  // Without a shared key the player must enter one, so the field starts open.
  // Once opened it stays open for the rest of the visit.
  const [expanded, setExpanded] = useState(!optional);

  if (!expanded) {
    return (
      <div className="flex-1 min-w-56 sm:pt-7">
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className="p-3 text-left text-orange-400 hover:text-orange-300 hover:underline transition-colors"
        >
          Input your own OpenRouter API key?
        </button>
      </div>
    );
  }

  return (
    <div className="flex-1 min-w-56">
      <label htmlFor="api-key-input" className="block text-sm font-medium text-orange-300 mb-2">
        OpenRouter API Key {optional ? '(optional)' : '(required)'}:
      </label>
      <div className="relative">
        <input
          id="api-key-input"
          type={showApiKey ? 'text' : 'password'}
          value={apiKey}
          onChange={(e) => onApiKeyChange(e.target.value)}
          placeholder="sk-or-v1-..."
          className="w-full p-3 pr-12 border border-orange-500 rounded-md bg-gray-800 text-orange-300 placeholder-gray-500 focus:ring-2 focus:ring-orange-400"
        />

        <button
          type="button"
          onClick={onToggleVisibility}
          aria-label={showApiKey ? 'Hide API key' : 'Show API key'}
          className="absolute right-0 inset-y-0 w-12 flex items-center justify-center text-gray-400 hover:text-orange-300 transition-colors"
        >
          {showApiKey ? <EyeOff size={20} /> : <Eye size={20} />}
        </button>
      </div>
      <p className="text-xs text-gray-400 mt-1">
        {optional && 'Leave blank to use the shared key, or use your own. '}
        Get your API key from{' '}
        <a
          href="https://openrouter.ai/app/keys"
          className="inline-flex items-center any-pointer-coarse:min-h-11 text-orange-400 hover:underline"
          target="_blank"
          rel="noopener noreferrer"
        >
          openrouter.ai
        </a>
      </p>
    </div>
  );
}
