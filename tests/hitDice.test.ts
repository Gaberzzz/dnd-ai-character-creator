import { describe, expect, it } from 'vitest';
import { getHitDiceByClass, getHitDiceGroups } from '~/utils/characterUtils';
import { sampleCharacter } from './fixtures/sampleCharacter';

const withClasses = (...classes: { name: string; level: number; hitDie?: number }[]) => ({
  ...sampleCharacter,
  classes: classes.map((c) => ({ subclass: '', ...c })),
});

describe('hit dice', () => {
  it('counts a homebrew class with its own die', () => {
    const c = withClasses(
      { name: 'Blood Hunter', level: 3, hitDie: 10 },
      { name: 'Rogue', level: 1 },
    );
    expect(getHitDiceByClass(c)).toBe('3d10 + 1d8');
    expect(getHitDiceGroups(c)).toContainEqual({ dieSides: 10, total: 3, remaining: 3 });
  });

  it('ignores the stored die of a class the app knows', () => {
    expect(getHitDiceByClass(withClasses({ name: 'Wizard', level: 2, hitDie: 12 }))).toBe('2d6');
  });
});
