import type { StorageProblem } from '~/hooks/useCharacterGenerator';
import { btnSecondary } from '~/utils/theme';

const MESSAGES: Record<StorageProblem, string> = {
  unreadable: "Your last character couldn't be read. If you exported it, you can import it here.",
  unsaved: "This browser isn't saving your character. Export it to keep your changes.",
};

interface StorageNoticeProps {
  problem: StorageProblem | null;
  onDismiss: () => void;
}

export default function StorageNotice({ problem, onDismiss }: StorageNoticeProps) {
  if (!problem) return null;
  return (
    <div
      role="alert"
      className="flex items-center gap-3 px-4 sm:px-6 py-2 bg-amber-950 border-b border-amber-600 text-sm text-amber-200"
    >
      <p className="flex-1 min-w-0">{MESSAGES[problem]}</p>
      <button onClick={onDismiss} className={btnSecondary}>
        Dismiss
      </button>
    </div>
  );
}
