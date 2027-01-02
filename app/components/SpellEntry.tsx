import { useRef, useState } from 'react';
import { ChevronDown, ChevronRight, Dice5, Sparkles } from 'lucide-react';
import CastPicker from '~/components/character-sheet/CastPicker';
import CritSwitch from '~/components/character-sheet/CritSwitch';
import type { LastCast } from '~/hooks/useCharacterSheet';
import { useDismiss } from '~/hooks/useDismiss';
import type { CharacterData } from '~/types/character';
import { readAttackBonus } from '~/utils/attacks';
import { SPELL_LEVEL_LABELS } from '~/utils/characterUtils';
import {
  spellLevel,
  spellRolls,
  type CastHow,
  type Spell,
  type SpellRolls,
} from '~/utils/spellRolls';
import {
  bodyText,
  btnDice,
  btnSmall,
  cardBg,
  cardBorder,
  divider,
  headingText,
  labelText,
  subHeadingText,
  touchTarget,
} from '~/utils/theme';

interface SpellEntryProps {
  character: CharacterData;
  spell: Spell;
  /** Whether it is in the list of cantrips, whatever level it says. */
  isCantrip?: boolean;
  /** When this spell was the last one cast. */
  lastCast?: LastCast;
  onCast: (how: CastHow) => void;
  onRollAttack: (spellName: string, attackBonus: string) => void;
  onRollDamage: (spellName: string, damageFormula: string, diceSides?: number) => void;
  onRollHealing: (spellName: string, healingFormula: string) => void;
  critOn: boolean;
  onToggleCrit: () => void;
}

// ── Abbreviation helpers ────────────────────────────────────────────────────

function abbrevCastingTime(ct: string): string {
  const lower = ct.toLowerCase().trim();
  if (lower === '1 action' || lower === 'action') return '1A';
  if (lower === '1 bonus action' || lower === 'bonus action') return '1BA';
  if (lower.includes('reaction')) return '1R';
  if (lower === 'instantaneous') return 'Inst';
  const mMatch = lower.match(/^(\d+)\s*minute/);
  if (mMatch) return `${mMatch[1]}m`;
  const hMatch = lower.match(/^(\d+)\s*hour/);
  if (hMatch) return `${hMatch[1]}h`;
  return ct.slice(0, 5);
}

function abbrevRangeBase(r: string): string {
  const lower = r.toLowerCase().trim();
  if (lower === 'self') return 'Self';
  if (lower === 'touch') return 'Touch';
  if (lower === 'unlimited') return 'Unlim';
  if (lower === 'sight') return 'Sight';
  if (lower === 'special') return 'Spec';
  const feetMatch = lower.match(/^(\d+)\s*feet?$/);
  if (feetMatch) return `${feetMatch[1]}ft`;
  const mileMatch = lower.match(/^(\d+)\s*miles?$/);
  if (mileMatch) return `${mileMatch[1]}mi`;
  return r.slice(0, 8);
}

function parseRange(range: string): { display: string; area?: string } {
  // e.g. "Self (15-foot cone)" or "60 feet (20-foot radius)"
  const parenMatch = range.match(/^(.+?)\s*\((.+)\)$/);
  if (parenMatch) {
    const base = parenMatch[1].trim();
    const areaRaw = parenMatch[2].trim();
    // "15-foot cone" → "15ft cone", "20-foot-radius sphere" → "20ft sphere"
    const area = areaRaw.replace(/(\d+)-foot(?:-radius)?/, '$1ft');
    return { display: abbrevRangeBase(base), area };
  }
  return { display: abbrevRangeBase(range) };
}

function abbrevDuration(dur: string, conc: boolean): string {
  const lower = dur.toLowerCase().trim();
  let abbrev = '';
  if (lower === 'instantaneous') abbrev = 'Inst';
  else if (lower === '1 round') abbrev = '1rnd';
  else if (lower.includes('until dispelled')) abbrev = '∞';
  else if (lower.includes('concentration')) {
    // "Concentration, up to 1 minute" style — extract the time
    const mM = lower.match(/(\d+)\s*minute/);
    const hM = lower.match(/(\d+)\s*hour/);
    if (mM) abbrev = `${mM[1]}m`;
    else if (hM) abbrev = `${hM[1]}h`;
    else abbrev = 'Conc';
  } else {
    const mMatch = lower.match(/^(\d+)\s*minute/);
    if (mMatch) abbrev = `${mMatch[1]}m`;
    else {
      const hMatch = lower.match(/^(\d+)\s*hour/);
      if (hMatch) abbrev = `${hMatch[1]}h`;
      else abbrev = dur.slice(0, 5);
    }
  }
  return conc ? `C·${abbrev}` : abbrev;
}

function abbrevComponents(components?: string): string {
  if (!components) return '';
  // "V, S, M (a bit of fleece)" → "V/S/M"
  return components
    .replace(/\s*\(.+\)/, '') // strip parenthetical material
    .replace(/,\s*/g, '/') // "V, S" → "V/S"
    .trim();
}

function buildNotes(
  duration: string,
  concentration: boolean,
  components?: string,
  area?: string,
): string {
  const parts: string[] = [];
  const durAbbrev = abbrevDuration(duration, concentration);
  if (durAbbrev) parts.push(durAbbrev);
  const compAbbrev = abbrevComponents(components);
  if (compAbbrev) parts.push(compAbbrev);
  if (area) parts.push(area);
  return parts.join(' · ');
}

/** "2d8 bludgeoning + 4d6 cold" → "2d8 + 4d6" */
const stripDamageTypes = (formula: string) => formula.replace(/\s+[a-zA-Z]+/g, '').trim();

function abbrevEffect({ damage, altDamage, healing }: SpellRolls): string {
  const shown = damage ?? healing;
  if (!shown) return '—';
  return [shown, ...(altDamage ? [altDamage] : [])].map(stripDamageTypes).join('/');
}

/** "DEX save, DC 15", with what is known of it. */
function saveText({ ability, dc }: NonNullable<SpellRolls['save']>): string {
  if (!ability) return dc === undefined ? 'Save' : `Save DC ${dc}`;
  return `${ability} save${dc === undefined ? '' : `, DC ${dc}`}`;
}

/** The short text for the collapsed row, what it means, and its color. */
function abbrevHitDC({ attack, save, autoHit, healing }: SpellRolls) {
  if (attack !== undefined) {
    return { text: attack || '—', title: `Spell Attack: ${attack}`, color: 'text-blue-300' };
  }
  if (save) {
    const text = [save.ability, save.dc].filter((part) => part !== undefined).join(' ');
    return { text: text || '—', title: saveText(save), color: 'text-purple-300' };
  }
  if (autoHit) return { text: 'Auto', title: 'Auto-hit', color: 'text-green-300' };
  if (healing) return { text: 'Heal', title: 'Healing spell', color: 'text-emerald-300' };
  return { text: '—', title: 'No attack', color: 'text-gray-500' };
}

const rollButton = `px-3 py-1.5 text-xs rounded transition-colors flex items-center gap-1.5 ${touchTarget}`;
const damageButton = `${rollButton} bg-orange-700 hover:bg-orange-600 text-orange-100`;

// ── Component ────────────────────────────────────────────────────────────────

/** A spell on the sheet: one line that opens to cast it, roll it and read it. */
export default function SpellEntry({
  character,
  spell,
  isCantrip = false,
  lastCast,
  onCast,
  onRollAttack,
  onRollDamage,
  onRollHealing,
  critOn,
  onToggleCrit,
}: SpellEntryProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const castButton = useRef<HTMLButtonElement>(null);
  const stopChoosing = () => {
    setChoosing(false);
    castButton.current?.focus({ preventScroll: true });
  };
  const castRef = useDismiss<HTMLDivElement>(choosing, stopChoosing);

  const { name, school, castingTime, range, duration, description, higherLevels } = spell;
  const { concentration = false, ritual = false, components = '' } = spell;

  const own = spellLevel(spell, isCantrip);
  const concentratingOn = character.concentratingOn;
  // A spell that goes on, such as Moonbeam, keeps its dice on later turns.
  const held =
    concentration && concentratingOn?.spell === name.trim() ? concentratingOn.level : undefined;
  const level = own === 0 ? 0 : (lastCast?.level ?? held ?? own);
  const rolls = spellRolls(character, spell, level);
  const { attack, save, autoHit, damage, altDamage, healing, notes: rollNotes } = rolls;

  const { display: rangeDisplay, area } = parseRange(range);
  // Closed, the row shows the spell itself rather than the last cast.
  const collapsed = level === own ? rolls : spellRolls(character, spell, own);
  const hitDC = abbrevHitDC(collapsed);
  const effect = abbrevEffect(collapsed);
  const notes = buildNotes(duration, concentration, components, area);

  const canRollAttack = attack !== undefined && readAttackBonus(attack).kind === 'hit';
  const canRoll = canRollAttack || !!damage || !!healing;
  const hasRollContent = attack !== undefined || !!save || autoHit || canRoll;

  /** Cantrips have nothing to choose, unless casting one ends another spell. */
  const hasChoice = own !== 0 || (concentration && !!concentratingOn);
  const startCast = () => {
    if (hasChoice) setChoosing(!choosing);
    else onCast({ kind: 'cantrip' });
  };

  return (
    <div className={`${cardBg} ${cardBorder} rounded-lg overflow-hidden`}>
      {/* ── Collapsed row ── */}
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        aria-expanded={isExpanded}
        className="w-full flex max-lg:flex-wrap items-center gap-2 px-3 py-2 any-pointer-coarse:min-h-11 hover:bg-gray-700/40 transition-colors text-left"
      >
        {/* Chevron */}
        <span className="text-gray-500 flex-shrink-0">
          {isExpanded ? (
            <ChevronDown className="w-3.5 h-3.5" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5" />
          )}
        </span>

        {/* Name */}
        <span
          className={`font-semibold text-sm flex-1 min-w-0 max-lg:basis-[calc(100%-2rem)] max-lg:break-words lg:truncate ${headingText}`}
        >
          {name}
        </span>

        {/* Time */}
        <span
          className="text-xs font-mono max-lg:ml-5.5 lg:w-10 flex-shrink-0 text-center text-amber-300"
          title={`Casting Time: ${castingTime}`}
        >
          {abbrevCastingTime(castingTime)}
        </span>

        {/* Range */}
        <span
          className="text-xs lg:w-14 lg:flex-shrink-0 min-w-0 text-center text-sky-300 truncate"
          title={`Range: ${range}`}
        >
          {rangeDisplay}
        </span>

        {/* Hit/DC */}
        <span
          className={`text-xs lg:w-16 flex-shrink-0 text-center font-mono ${hitDC.color}`}
          title={hitDC.title}
        >
          {hitDC.text}
        </span>

        {/* Effect */}
        <span
          className={`text-xs lg:w-16 flex-shrink-0 text-center font-mono ${
            collapsed.damage
              ? 'text-orange-300'
              : collapsed.healing
                ? 'text-emerald-300'
                : 'text-gray-500'
          }`}
          title={
            collapsed.damage
              ? `Damage: ${collapsed.damage}`
              : collapsed.healing
                ? `Healing: ${collapsed.healing}`
                : ''
          }
        >
          {effect}
        </span>

        {/* Notes */}
        <span
          className={`max-lg:hidden text-xs flex-shrink min-w-0 truncate text-right ${labelText}`}
          title={`Duration: ${duration} | Components: ${components}`}
        >
          {notes || '—'}
        </span>
      </button>

      {/* ── Expanded panel ── */}
      {isExpanded && (
        <div className={`border-t ${divider} px-4 py-3 space-y-3`}>
          <div ref={castRef}>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <button
                ref={castButton}
                onClick={startCast}
                aria-label={`Cast ${name}`}
                aria-expanded={hasChoice ? choosing : undefined}
                className={`${btnSmall} inline-flex items-center justify-center gap-1.5`}
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden />
                Cast
              </button>
              {lastCast && <span className={`text-sm ${bodyText}`}>{lastCast.text}</span>}
            </div>
            {choosing && (
              <CastPicker
                character={character}
                spell={spell}
                isCantrip={isCantrip}
                onCast={(how) => {
                  stopChoosing();
                  onCast(how);
                }}
                onCancel={stopChoosing}
              />
            )}
          </div>

          {/* Roll buttons */}
          {hasRollContent && (
            <div className="space-y-1.5">
              {canRoll && level !== null && level !== own && (
                <p className={`text-xs font-semibold ${subHeadingText}`}>
                  Rolls for {SPELL_LEVEL_LABELS[level - 1]} level
                </p>
              )}
              <div className="flex flex-wrap items-center gap-2">
                {canRollAttack && (
                  <button
                    onClick={() => onRollAttack(name, attack)}
                    className={`${btnDice} gap-1.5 px-3 py-1.5 text-xs`}
                    title={`Roll ${name} Attack`}
                  >
                    <Dice5 className="w-3.5 h-3.5" />
                    <span>Attack {attack}</span>
                  </button>
                )}
                {save && (
                  <span className="text-xs font-medium text-purple-300 px-2 py-1 bg-purple-900/30 border border-purple-700 rounded">
                    {saveText(save)}
                  </span>
                )}
                {autoHit && (
                  <span className="text-xs font-medium text-green-300 px-2 py-1 bg-green-900/30 border border-green-700 rounded">
                    Auto-hit
                  </span>
                )}
                {damage &&
                  (altDamage ? (
                    <>
                      <button
                        onClick={() => onRollDamage(name, damage, 8)}
                        className={damageButton}
                      >
                        <Dice5 className="w-3.5 h-3.5" />
                        <span>d8 ({stripDamageTypes(damage)})</span>
                      </button>
                      <button
                        onClick={() => onRollDamage(name, altDamage, 12)}
                        className={damageButton}
                      >
                        <Dice5 className="w-3.5 h-3.5" />
                        <span>d12 ({stripDamageTypes(altDamage)})</span>
                      </button>
                    </>
                  ) : (
                    <button onClick={() => onRollDamage(name, damage)} className={damageButton}>
                      <Dice5 className="w-3.5 h-3.5" />
                      <span>Damage {damage}</span>
                    </button>
                  ))}
                {attack !== undefined && (
                  <CritSwitch name={name} on={critOn} onToggle={onToggleCrit} />
                )}
                {healing && (
                  <button
                    onClick={() => onRollHealing(name, healing)}
                    className={`${rollButton} bg-emerald-700 hover:bg-emerald-600 text-emerald-100`}
                  >
                    <Dice5 className="w-3.5 h-3.5" />
                    <span>Heal {healing}</span>
                  </button>
                )}
              </div>
              {rollNotes.map((note) => (
                <p key={note} className="text-xs text-amber-300">
                  {note}
                </p>
              ))}
            </div>
          )}

          {/* Detail grid */}
          <div className="grid grid-cols-1 min-[26rem]:grid-cols-2 gap-x-4 gap-y-1 text-xs">
            <div className="flex gap-1.5">
              <span className={labelText}>School:</span>
              <span className={subHeadingText}>{school}</span>
            </div>
            <div className="flex gap-1.5">
              <span className={labelText}>Time:</span>
              <span className={subHeadingText}>{castingTime}</span>
            </div>
            <div className="flex gap-1.5">
              <span className={labelText}>Range:</span>
              <span className={subHeadingText}>{range}</span>
            </div>
            <div className="flex gap-1.5">
              <span className={labelText}>Duration:</span>
              <span className={subHeadingText}>{duration}</span>
            </div>
          </div>

          {/* Flags row */}
          <div className="flex flex-wrap gap-2 text-xs">
            {concentration && (
              <span className="px-2 py-0.5 rounded bg-orange-700/60 text-orange-200 font-medium">
                Concentration
              </span>
            )}
            {ritual && (
              <span className="px-2 py-0.5 rounded bg-indigo-700/60 text-indigo-200 font-medium">
                Ritual
              </span>
            )}
            {components && (
              <span className={`px-2 py-0.5 rounded bg-gray-700 ${subHeadingText}`}>
                {components}
              </span>
            )}
          </div>

          {/* Description */}
          {description && (
            <p className={`text-xs leading-relaxed ${subHeadingText}`}>{description}</p>
          )}

          {/* Higher levels / cantrip scaling */}
          {higherLevels && (
            <div className="border-t border-gray-700 pt-2">
              <p className="text-xs leading-relaxed text-amber-200/80">
                <span className="font-semibold text-amber-300">
                  {own === 0 ? 'Cantrip Scaling. ' : 'At Higher Levels. '}
                </span>
                {higherLevels.replace(/^(At Higher Levels\.?\s*|Cantrip Scaling\.?\s*)/i, '')}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
