import { useState, type ReactNode } from 'react';
import { Brain, HeartCrack, HeartPulse, Skull, Star, Undo2 } from 'lucide-react';
import ConcentrationPanel from '~/components/character-sheet/ConcentrationPanel';
import ConditionsPanel from '~/components/character-sheet/ConditionsPanel';
import DeathSavesPanel from '~/components/character-sheet/DeathSavesPanel';
import { useDismiss } from '~/hooks/useDismiss';
import type { CharacterData } from '~/types/character';
import { SPELL_LEVEL_LABELS } from '~/utils/characterUtils';
import { concentrationBonus, concentrationDC, endingCondition } from '~/utils/concentration';
import { activeStatus } from '~/utils/conditions';
import { lifeState } from '~/utils/lifeState';
import { bodyText, cardBg, divider, labelText } from '~/utils/theme';

interface StatusBarProps {
  character: CharacterData;
  /** What undo takes back. Without it there is nothing to undo. */
  undoLabel?: string;
  onUndo: () => void;
  onRollDeathSave: () => void;
  onSetDeathSaves: (successes: number, failures: number) => void;
  onSetStable: (stable: boolean) => void;
  onNotDead: () => void;
  onRollConcentrationSave: () => void;
  onResolveSave: (passed: boolean) => void;
  onEndConcentration: () => void;
  onToggleCondition: (key: string) => void;
  onSetExhaustion: (level: number) => void;
  onToggleInspiration: () => void;
  /** Shown under the status, or beside it on desktop. */
  children: ReactNode;
}

type Panel = 'saves' | 'concentration' | 'conditions';

/** How many names fit beside the other buttons on a phone. */
const NAMES_SHOWN = 2;

const box =
  'rounded border text-left transition-colors min-h-9 any-pointer-coarse:min-h-11 any-pointer-coarse:min-w-11 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400';
const plain = `${box} bg-gray-700 border-gray-500 hover:bg-gray-600`;

const LOOK = {
  dying: { Icon: HeartCrack, row: 'bg-red-950 border-red-500' },
  stable: { Icon: HeartPulse, row: 'bg-sky-950 border-sky-500' },
  dead: { Icon: Skull, row: 'bg-black border-gray-400' },
};

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function Tally({ word, n }: { word: string; n: number }) {
  return (
    <span className="whitespace-nowrap">
      {word} {n}/3{' '}
      <span aria-hidden className="max-[374px]:hidden">
        {'●'.repeat(n) + '○'.repeat(3 - n)}
      </span>
    </span>
  );
}

/** The character's state, pinned in every section: dying, conditions, Inspiration and undo. */
export default function StatusBar({
  character,
  undoLabel,
  onUndo,
  onRollDeathSave,
  onSetDeathSaves,
  onSetStable,
  onNotDead,
  onRollConcentrationSave,
  onResolveSave,
  onEndConcentration,
  onToggleCondition,
  onSetExhaustion,
  onToggleInspiration,
  children,
}: StatusBarProps) {
  const [open, setOpen] = useState<Panel | null>(null);
  const close = () => setOpen(null);
  const ref = useDismiss<HTMLDivElement>(open !== null, close);
  const flip = (panel: Panel) => setOpen(open === panel ? null : panel);

  const state = lifeState(character);
  const concentration = state === 'up' ? character.concentratingOn : undefined;
  // Otherwise the panel would be open the next time the character drops or concentrates.
  if (open === 'saves' && state === 'up') close();
  if (open === 'concentration' && !concentration) close();

  const { successes, failures, outright } = character.deathSaves ?? { successes: 0, failures: 0 };
  const reason = outright ? ': the damage left over reached the HP maximum' : '';
  const names = activeStatus(character);
  const more = names.length - NAMES_SHOWN;
  const inspired = !!character.inspiration;

  const spoken = {
    up: '',
    dying: `Unconscious, dying, ${count(successes, 'success', 'successes')}, ${count(failures, 'failure', 'failures')}`,
    stable: 'Unconscious, stable',
    dead: `Dead${reason}`,
  }[state];
  const look = state === 'up' ? null : LOOK[state];

  const [due, ...later] = concentration?.saves ?? [];
  const dc = due && concentrationDC(due);
  const ending = concentration ? endingCondition(character) : null;
  const level = concentration?.level
    ? `, ${SPELL_LEVEL_LABELS[concentration.level - 1]} level`
    : '';
  const spokenConcentration = [
    `Concentrating on ${concentration?.spell}${level}`,
    ...(dc
      ? [`Save DC ${dc} due${later.length > 0 ? `, ${later.length} more after it` : ''}`]
      : []),
    ...(ending ? [`${ending} ends it`] : []),
    'Change',
  ].join('. ');
  // Without a number to add, the panel says why and takes the result by hand.
  const rollSave = () =>
    concentrationBonus(character) === null ? setOpen('concentration') : onRollConcentrationSave();

  return (
    <div ref={ref} role="group" aria-label="Status" className="relative">
      {concentration && (
        <div className="flex gap-1.5 px-4 sm:px-6 py-1 border-b bg-indigo-950 border-indigo-400">
          <button
            onClick={() => flip('concentration')}
            aria-expanded={open === 'concentration'}
            aria-label={spokenConcentration}
            className={`${plain} flex-1 min-w-0 px-2 py-0.5 flex items-center gap-2`}
          >
            <Brain className="w-4 h-4 flex-shrink-0 text-white max-[374px]:hidden" aria-hidden />
            <span className="min-w-0 leading-tight">
              <span className="text-sm font-bold text-white line-clamp-2 break-words">
                Concentrating: {concentration.spell}
              </span>
              {ending && <span className={`block text-xs ${bodyText}`}>{ending} ends it</span>}
            </span>
          </button>
          {dc && (
            <button
              onClick={rollSave}
              aria-label={`Roll concentration save, DC ${dc}`}
              className={`${box} flex-shrink-0 px-3 bg-orange-700 hover:bg-orange-600 border-orange-400 text-sm font-semibold text-white`}
            >
              Save DC {dc}
            </button>
          )}
          {ending && (
            <button
              onClick={onEndConcentration}
              aria-label={`End concentration on ${concentration.spell}`}
              className={`${plain} flex-shrink-0 px-2 text-center text-sm font-semibold text-white`}
            >
              End
            </button>
          )}
        </div>
      )}
      {look && (
        <div className={`flex gap-1.5 px-4 sm:px-6 py-1 border-b ${look.row}`}>
          <button
            onClick={() => flip('saves')}
            aria-expanded={open === 'saves'}
            aria-label={`${spoken}. Change`}
            className={`${plain} flex-1 min-w-0 px-2 py-0.5 flex items-center gap-2`}
          >
            <look.Icon
              className="w-4 h-4 flex-shrink-0 text-white max-[374px]:hidden"
              aria-hidden
            />
            <span className="min-w-0 leading-tight">
              <span className="block text-sm font-bold text-white">
                {state === 'dead' ? 'Dead' : `Unconscious, ${state}`}
                {reason && <span className="text-xs font-normal">{reason}</span>}
              </span>
              {state === 'dying' && (
                <span className={`flex flex-wrap gap-x-2 text-xs ${bodyText}`}>
                  <Tally word="Saved" n={successes} />
                  <Tally word="Failed" n={failures} />
                </span>
              )}
            </span>
          </button>
          {state === 'dying' && (
            <button
              onClick={onRollDeathSave}
              className={`${box} flex-shrink-0 px-3 bg-orange-700 hover:bg-orange-600 border-orange-400 text-sm font-semibold text-white`}
            >
              Death save
            </button>
          )}
        </div>
      )}
      <div className="xl:flex">
        <div
          className={`xl:flex-1 min-w-0 flex gap-1.5 px-4 sm:px-6 py-1 border-b ${cardBg} ${divider}`}
        >
          <button
            role="switch"
            aria-checked={inspired}
            aria-label="Inspiration"
            title="Inspiration"
            onClick={onToggleInspiration}
            className={`${
              inspired
                ? `${box} bg-yellow-300 border-yellow-100 text-gray-950`
                : `${plain} ${bodyText}`
            } flex-shrink-0 px-2 flex items-center justify-center gap-1 text-xs font-semibold`}
          >
            <Star className="w-4 h-4" fill={inspired ? 'currentColor' : 'none'} aria-hidden />
            <span className="max-sm:hidden">Inspiration</span>
          </button>
          <button
            onClick={() => flip('conditions')}
            aria-expanded={open === 'conditions'}
            aria-label={`Conditions: ${names.join(', ') || 'none'}. Change`}
            className={`${plain} flex-1 min-w-0 px-2 py-0.5 text-sm leading-tight break-words ${
              names.length > 0 ? 'font-semibold text-white' : labelText
            }`}
          >
            {names.length === 0
              ? 'Conditions'
              : [...names.slice(0, NAMES_SHOWN), ...(more > 0 ? [`+${more} more`] : [])].join(', ')}
          </button>
          {undoLabel && (
            <button
              onClick={onUndo}
              aria-label={`Undo ${undoLabel}`}
              className={`${plain} flex-shrink-0 max-w-28 sm:max-w-60 px-2 py-0.5 leading-tight ${bodyText}`}
            >
              <span className="flex items-center gap-1 text-sm font-semibold">
                <Undo2 className="w-3.5 h-3.5" aria-hidden />
                Undo
              </span>
              <span className="block text-xs">{undoLabel}</span>
            </button>
          )}
        </div>
        {children}
      </div>

      {open && (
        // Phones have little room under the pinned bars, so there it sits above the bottom bar.
        <div
          className={`max-sm:fixed max-sm:bottom-[calc(4rem+env(safe-area-inset-bottom))] sm:absolute sm:top-full inset-x-0 z-10 max-h-[50dvh] overflow-y-auto ${cardBg} border-y-2 border-orange-500 shadow-lg px-4 sm:px-6 py-3`}
        >
          {open === 'saves' ? (
            <DeathSavesPanel
              character={character}
              onSetDeathSaves={onSetDeathSaves}
              onSetStable={onSetStable}
              onNotDead={onNotDead}
              onClose={close}
            />
          ) : open === 'concentration' ? (
            <ConcentrationPanel
              character={character}
              onResolveSave={onResolveSave}
              onEnd={onEndConcentration}
              onClose={close}
            />
          ) : (
            <ConditionsPanel
              character={character}
              onToggleCondition={onToggleCondition}
              onSetExhaustion={onSetExhaustion}
              onClose={close}
            />
          )}
        </div>
      )}
    </div>
  );
}
