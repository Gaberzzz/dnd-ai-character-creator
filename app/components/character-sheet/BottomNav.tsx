import { useState } from 'react';
import { BicepsFlexed, Dice5, Ellipsis, Sparkles, Swords, type LucideIcon } from 'lucide-react';
import { useDismiss } from '~/hooks/useDismiss';
import { BAR_SECTIONS, MORE_SECTIONS, SECTION_LABELS, type Section } from '~/utils/sheetSections';
import { cardBg, divider, headingText, labelText } from '~/utils/theme';

interface BottomNavProps {
  section: Section;
  onSelect: (section: Section) => void;
}

const ICONS: Record<(typeof BAR_SECTIONS)[number], LucideIcon> = {
  stats: BicepsFlexed,
  actions: Swords,
  spells: Sparkles,
  rolls: Dice5,
};

const itemClass =
  'flex-1 min-w-0 min-h-14 px-0.5 flex flex-col items-center justify-center gap-0.5 text-xs font-medium';

/** Phones only: moves between the sheet's sections. */
export default function BottomNav({ section, onSelect }: BottomNavProps) {
  const [moreOpen, setMoreOpen] = useState(false);
  const ref = useDismiss<HTMLElement>(moreOpen, () => setMoreOpen(false));
  const inMore = (MORE_SECTIONS as readonly Section[]).includes(section);

  const select = (next: Section) => {
    setMoreOpen(false);
    onSelect(next);
  };

  return (
    <nav
      ref={ref}
      aria-label="Sheet sections"
      className={`sm:hidden fixed inset-x-0 bottom-0 z-40 ${cardBg} border-t ${divider} pb-[env(safe-area-inset-bottom)]`}
    >
      {moreOpen && (
        <div
          className={`absolute right-2 bottom-full mb-2 w-48 rounded-lg border border-orange-500 shadow-lg overflow-hidden ${cardBg}`}
        >
          {MORE_SECTIONS.map((s) => (
            <button
              key={s}
              onClick={() => select(s)}
              className={`block w-full min-h-12 px-4 text-left text-sm font-medium ${
                section === s ? headingText : 'text-gray-300'
              }`}
            >
              {SECTION_LABELS[s]}
            </button>
          ))}
        </div>
      )}
      <div className="flex">
        {BAR_SECTIONS.map((s) => {
          const Icon = ICONS[s];
          return (
            <button
              key={s}
              onClick={() => select(s)}
              aria-current={section === s ? 'page' : undefined}
              className={`${itemClass} ${section === s ? headingText : labelText}`}
            >
              <Icon size={20} aria-hidden />
              {SECTION_LABELS[s]}
            </button>
          );
        })}
        <button
          onClick={() => setMoreOpen((open) => !open)}
          aria-expanded={moreOpen}
          aria-current={inMore ? 'page' : undefined}
          className={`${itemClass} ${inMore ? headingText : labelText}`}
        >
          <Ellipsis size={20} aria-hidden />
          More
        </button>
      </div>
    </nav>
  );
}
