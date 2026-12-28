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

  it('starts with average hit points, no house rules and nothing else chosen', () => {
    expect(levelUpStart(sampleCharacter).choices).toEqual({
      edition: '2024',
      target: { index: 0 },
      hitDice: {},
      requirementsWaived: false,
      hp: { method: 'average' },
      hpBonus: null,
      advancement: null,
      houseRules: false,
      dmBonus: null,
      fixes: {},
      notes: '',
    });
  });

  it("starts on the character's edition", () => {
    const character = { ...sampleCharacter, rulesEdition: '2014' as const };
    expect(levelUpStart(character).choices.edition).toBe('2014');
  });

  it('leaves the class open when there are several', () => {
    const classes = [
      { name: 'Cleric', subclass: '', level: 1 },
      { name: 'Sorcerer', subclass: '', level: 1 },
    ];
    expect(levelUpStart({ ...sampleCharacter, classes }).choices.target).toBeNull();
  });

  it('selects the class of a character saved in the old format', () => {
    const old = { ...withoutClasses(), class: 'Wizard', level: '2' };
    expect(levelUpStart(old).choices.target).toEqual({ index: 0 });
  });
});
