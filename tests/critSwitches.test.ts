import { describe, expect, it } from 'vitest';
import { afterToHit, attackKey, NO_CRITS, spellKey, toggleCrit } from '~/utils/critSwitches';

const [first, second] = [attackKey(0), attackKey(1)];
const on = (...keys: string[]) => new Set(keys);

describe('crit switches', () => {
  it('have one key per attack in the list, and one per spell name', () => {
    expect([first, second, spellKey('Fire Bolt')]).toEqual([
      'attack:0',
      'attack:1',
      'spell:Fire Bolt',
    ]);
  });

  it.each([
    ['a natural 20 turns on its own', NO_CRITS, first, 20, on(first)],
    ['a natural 20 turns the others off', on(second), first, 20, on(first)],
    ['a second natural 20 keeps it on', on(first), first, 20, on(first)],
    ['any other roll turns it off', on(first), first, undefined, NO_CRITS],
    ['a natural 1 turns it off', on(first), first, 1, NO_CRITS],
    ['another attack turns all off', on(first, second), spellKey('X'), undefined, NO_CRITS],
  ] as const)('%s', (_, before, key, natural, after) => {
    expect(afterToHit(before, key, 'Axe', natural).switches).toEqual(after);
  });

  it.each([
    [NO_CRITS, 20, 'Crit on for Axe'],
    [on(second), 20, 'Crit on for Axe'],
    [on(first), undefined, 'Crit off'],
    [on(first), 20, ''],
    [NO_CRITS, undefined, ''],
  ] as const)('say what changed: %#', (before, natural, notice) => {
    expect(afterToHit(before, first, 'Axe', natural).notice).toBe(notice);
  });

  it('can be switched by hand without touching the others', () => {
    const both = toggleCrit(on(first), second);
    expect(both).toEqual(on(first, second));
    expect(toggleCrit(both, first)).toEqual(on(second));
  });
});
