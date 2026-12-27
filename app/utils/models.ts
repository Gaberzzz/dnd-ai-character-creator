/** The AI models a player can choose on the generator page. */
export type ModelId = 'free' | 'sonnet-5.6';

export interface ModelOption {
  id: ModelId;
  /** The text shown in the dropdown. */
  label: string;
  cost: 'free' | 'paid';
  /** OpenRouter model slugs, tried in this order. */
  openRouterModels: [string, ...string[]];
}

// The page sends only an option id. The server calls only the slugs listed here,
// so a request can never reach a model outside this list.
export const MODEL_OPTIONS: readonly ModelOption[] = [
  {
    id: 'free',
    label: 'Free models (default)',
    cost: 'free',
    openRouterModels: ['z-ai/glm-5.3:free', 'prime-intellect/intellect-4:free', 'openrouter/free'],
  },
  {
    id: 'sonnet-5.6',
    label: 'Claude Sonnet 5.6 (paid)',
    cost: 'paid',
    openRouterModels: ['anthropic/claude-sonnet-5.6'],
  },
];

export const DEFAULT_MODEL_ID: ModelId = 'free';

export function findModelOption(id: string): ModelOption | undefined {
  return MODEL_OPTIONS.find((option) => option.id === id);
}
