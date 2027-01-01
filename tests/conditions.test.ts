import { describe, expect, it } from 'vitest';
import { activeStatus, CONDITIONS, exhaustionReminder } from '~/utils/conditions';
import { sampleCharacter } from './fixtures/sampleCharacter';

describe('conditions', () => {
  it('has the 14 conditions, each with a short reminder', () => {
    expect(CONDITIONS).toHaveLength(14);
    expect(new Set(CONDITIONS.map((c) => c.key)).size).toBe(14);
    for (const { key, name, reminder } of CONDITIONS) {
      expect(name.toLowerCase()).toBe(key);
      expect(reminder.length, key).toBeGreaterThan(10);
      expect(reminder.length, key).toBeLessThanOrEqual(160);
    }
  });

  it.each([
    [1, '−2 ', '−5 feet'],
    [2, '−4 ', '−10 feet'],
    [3, '−6 ', '−15 feet'],
    [4, '−8 ', '−20 feet'],
    [5, '−10 ', '−25 feet'],
  ])('works out exhaustion %i', (level, tests, speed) => {
    expect(exhaustionReminder(level)).toContain(tests);
    expect(exhaustionReminder(level)).toContain(speed);
  });

  it('says that level 6 is death', () => {
    expect(exhaustionReminder(6)).toMatch(/dies/);
  });

  it('lists what is active, exhaustion first', () => {
    expect(activeStatus(sampleCharacter)).toEqual([]);
    expect(
      activeStatus({ ...sampleCharacter, exhaustion: 2, conditions: ['prone', 'blinded'] }),
    ).toEqual(['Exhaustion 2', 'Prone', 'Blinded']);
  });
});
