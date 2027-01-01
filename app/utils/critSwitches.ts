/**
 * Which attacks roll their damage as a critical hit. Pure functions over the set of keys that are
 * on. None of it is saved with the character.
 */

export type CritSwitches = ReadonlySet<string>;

export const NO_CRITS: CritSwitches = new Set();

/** By position, because two attacks in the list can have the same name. */
export const attackKey = (index: number) => `attack:${index}`;
/** By name, because a cantrip can show in both Actions and Spells. */
export const spellKey = (name: string) => `spell:${name}`;

export function toggleCrit(switches: CritSwitches, key: string): CritSwitches {
  const next = new Set(switches);
  if (!next.delete(key)) next.add(key);
  return next;
}

/**
 * A natural 20 turns on the switch of the attack that rolled it. Any to-hit roll turns the others
 * off. `notice` says what changed, for the player to read or hear with the result.
 */
export function afterToHit(
  switches: CritSwitches,
  key: string,
  name: string,
  natural: number | undefined,
): { switches: CritSwitches; notice: string } {
  if (natural === 20) {
    return { switches: new Set([key]), notice: switches.has(key) ? '' : `Crit on for ${name}` };
  }
  return { switches: NO_CRITS, notice: switches.size > 0 ? 'Crit off' : '' };
}
