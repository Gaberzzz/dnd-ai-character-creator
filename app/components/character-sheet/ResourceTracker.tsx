import { labelText, touchTarget } from '~/utils/theme';

interface ResourceTrackerProps {
  /** Shown in front, such as "1st". */
  title?: string;
  /** One of them, for the buttons' names: "a 1st level slot". */
  one: string;
  /** Shown after the count, such as "(3rd level)". */
  note?: string;
  /** Can be more than the total after the character lost levels. */
  used: number;
  total: number;
  /** The color of a marker that is available. */
  color: string;
  /** 1 uses one up and -1 gives one back. */
  onChange: (delta: number) => void;
}

/** How many of a limited resource are left, in numbers and markers, with buttons to change it. */
export default function ResourceTracker({
  title,
  one,
  note,
  used,
  total,
  color,
  onChange,
}: ResourceTrackerProps) {
  const left = Math.max(0, total - used);
  const button = `px-2 py-0.5 rounded bg-gray-600 hover:bg-gray-500 text-gray-200 text-xs font-medium disabled:opacity-40 disabled:cursor-not-allowed ${touchTarget}`;
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      {title && <span className={`text-xs w-10 flex-shrink-0 ${labelText}`}>{title}</span>}
      {/* Too small to tap accurately, so on touch screens they only show the count. The buttons do
          the same at every size, which is also why the markers are hidden from screen readers. */}
      <div className="flex flex-wrap items-center gap-1 min-w-0" aria-hidden>
        {Array.from({ length: total }, (_, i) => (
          <button
            key={i}
            tabIndex={-1}
            onClick={() => onChange(i < left ? 1 : -1)}
            title={i < left ? `Use ${one}` : `Restore ${one}`}
            className={`w-4 h-4 rounded-full border-2 transition-colors any-pointer-coarse:pointer-events-none ${
              i < left ? color : 'bg-transparent border-gray-500 hover:border-gray-300'
            }`}
          />
        ))}
      </div>
      <span className="text-xs text-gray-300">
        {left} of {total} left{note && ` ${note}`}
      </span>
      <div className="flex gap-1 ml-auto">
        <button
          onClick={() => onChange(1)}
          disabled={left === 0}
          aria-label={`Use ${one}`}
          className={button}
        >
          Use
        </button>
        <button
          onClick={() => onChange(-1)}
          disabled={left === total}
          aria-label={`Restore ${one}`}
          className={button}
        >
          Restore
        </button>
      </div>
    </div>
  );
}
