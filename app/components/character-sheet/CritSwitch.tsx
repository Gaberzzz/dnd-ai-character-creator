import { touchTarget } from '~/utils/theme';

interface CritSwitchProps {
  /** The attack or spell. */
  name: string;
  on: boolean;
  onToggle: () => void;
}

/** While on, the attack's damage rolls twice the dice. */
export default function CritSwitch({ name, on, onToggle }: CritSwitchProps) {
  return (
    <button
      role="switch"
      aria-checked={on}
      aria-label={`${name} crit`}
      title="Roll this attack's damage with twice the dice"
      onClick={onToggle}
      className={`flex-shrink-0 px-2 py-1 rounded border text-xs font-semibold transition-colors ${touchTarget} ${
        on
          ? 'bg-red-700 border-red-300 text-white'
          : 'bg-transparent border-gray-500 text-gray-300 hover:bg-gray-600'
      }`}
    >
      {on ? 'Crit ×2 dice' : 'Crit'}
    </button>
  );
}
