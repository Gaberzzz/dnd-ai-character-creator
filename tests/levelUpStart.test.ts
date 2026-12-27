import { describe, expect, it } from 'vitest';
import { levelUpStart } from '~/utils/levelUpStart';
import { findModelOption } from '~/utils/models';
import { sampleCharacter, withoutClasses } from './fixtures/sampleCharacter';

describe('levelUpStart', () => {
  it('starts on the free models, so a level-up never spends credit by default', () => {
    const { modelId } = levelUpStart(sampleCharacter);
    expect(modelId).toBe('free');
    expect(findModelOption(modelId)?.cost).toBe('free');
  });

  it("asks for one more level of the character's class", () => {
    expect(levelUpStart(sampleCharacter).prompt).toBe('Level up 1 level of Ranger');
  });

  it('uses the first class of a multiclass character', () => {
    const classes = [
      { name: 'Cleric', subclass: '', level: 1 },
      { name: 'Sorcerer', subclass: '', level: 1 },
    ];
    expect(levelUpStart({ ...sampleCharacter, classes }).prompt).toBe('Level up 1 level of Cleric');
  });

  it('reads the class of a character saved in the old format', () => {
    expect(levelUpStart({ ...withoutClasses(), class: 'Wizard' }).prompt).toBe(
      'Level up 1 level of Wizard',
    );
  });
});
