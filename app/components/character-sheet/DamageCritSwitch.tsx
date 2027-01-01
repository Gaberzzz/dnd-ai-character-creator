import { touchTarget } from '~/utils/theme';

interface DamageCritSwitchProps {
  on: boolean;
  onToggle: () => void;
}

/** Only matters at 0 hit points, where a crit is two failed death saves. */
export default function DamageCritSwitch({ on, onToggle }: DamageCritSwitchProps) {
  return (
    <button
      role="switch"
      aria-checked={on}
      aria-label="Damage is a crit"
      title="A crit at 0 hit points is two failed death saves"
      onClick={onToggle}
      className={`px-2 py-1 rounded border text-xs font-semibold transition-colors ${touchTarget} ${
        on
          ? 'bg-red-700 border-red-300 text-white'
          : 'bg-transparent border-gray-500 text-gray-300 hover:bg-gray-600'
      }`}
    >
      {on ? 'Crit ✓' : 'Crit'}
    </button>
  );
}
