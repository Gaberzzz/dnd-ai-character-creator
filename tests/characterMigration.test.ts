import { describe, expect, it } from 'vitest';
import { migrateCharacterData } from '~/utils/characterMigration';
import { sampleCharacter, withoutClasses } from './fixtures/sampleCharacter';

/** The sample character as an older version of the app saved it: one class, level as text. */
function oldSingleClass(level: string) {
  return {
    ...withoutClasses(),
    class: 'Wizard',
    subclass: 'Evocation',
    level,
    classDescription: 'A scholarly magic-user.',
  };
}

describe('migrateCharacterData', () => {
  it('returns a character already in the current shape unchanged', () => {
    const input = structuredClone(sampleCharacter);

    expect(migrateCharacterData(input)).toEqual(sampleCharacter);
  });

  it('turns an old single-class character into a classes array', () => {
    const result = migrateCharacterData(oldSingleClass('3'));

    expect(result.classes).toEqual([
      { name: 'Wizard', subclass: 'Evocation', level: 3, description: 'A scholarly magic-user.' },
    ]);
  });

  it("keeps the old fields and the player's data", () => {
    const result = migrateCharacterData(oldSingleClass('3'));

    expect(result.class).toBe('Wizard');
    expect(result.subclass).toBe('Evocation');
    expect(result.level).toBe('3');
    expect(result.characterName).toBe('Smoke Test');
    expect(result.strength).toBe('12');
    expect(result.attacks).toEqual(sampleCharacter.attacks);
  });

  it('uses level 1 when the old level is not a number', () => {
    const result = migrateCharacterData(oldSingleClass('unknown'));

    expect(result.classes?.[0].level).toBe(1);
  });

  it('gives an empty classes array when there is no class at all', () => {
    expect(migrateCharacterData(withoutClasses()).classes).toEqual([]);
  });

  it('keeps the play style through export and import, in both formats', () => {
    for (const saved of [sampleCharacter, oldSingleClass('3')]) {
      const file = JSON.stringify({ ...saved, playStyle: 'Shoot from hiding.' });
      expect(migrateCharacterData(JSON.parse(file)).playStyle).toBe('Shoot from hiding.');
    }
  });

  it('does not add a play style to a character saved without one', () => {
    expect(migrateCharacterData(oldSingleClass('3'))).not.toHaveProperty('playStyle');
  });
});
