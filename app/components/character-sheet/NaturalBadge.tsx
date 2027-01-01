import { Star, TriangleAlert } from 'lucide-react';

/**
 * Marks a roll whose d20 showed 20 or 1. Hidden from screen readers, because the breakdown beside
 * it says the same.
 */
export default function NaturalBadge({ natural }: { natural?: number }) {
  // Other players' rolls come from the server unchecked.
  if (natural !== 20 && natural !== 1) return null;
  const Icon = natural === 20 ? Star : TriangleAlert;
  return (
    <span
      aria-hidden
      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-xs font-bold ${
        natural === 20 ? 'bg-yellow-300 text-gray-950' : 'bg-red-800 text-white'
      }`}
    >
      <Icon className="w-3 h-3" />
      Natural {natural}
    </span>
  );
}
