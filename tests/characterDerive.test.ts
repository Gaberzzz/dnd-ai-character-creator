import { describe, expect, it } from 'vitest';
import {
  deriveStats,
  initiativeOf,
  preserveImpliedBonuses,
  setDexterity,
  setInitiative,
  syncInitiative,
} from '~/utils/characterDerive';
import type { CharacterData } from '~/types/character';
import { INITIATIVE, withInitiative } from './fixtures/initiative';
import { sampleCharacter } from './fixtures/sampleCharacter';

const ranger = () => structuredClone(sampleCharacter);

describe('deriveStats', () => {
  it('sets ability modifiers from scores', () => {
    const c = deriveStats({ ...ranger(), charisma: '8', intelligence: '10', dexterity: '17' });
    expect(c.charismaMod).toBe('-1');
    expect(c.intelligenceMod).toBe('+0');
    expect(c.dexterityMod).toBe('+3');
  });

  it('fills all 18 skills and all 6 saves from proficiency and level', () => {
    const c = deriveStats(ranger()); // DEX 16 (+3), WIS 15 (+2), level 3 → PB +2
    expect(Object.keys(c.skills)).toHaveLength(18);
    expect(c.skills.stealth).toEqual({ proficient: true, value: '+5' });
    expect(c.skills.perception).toEqual({ proficient: false, value: '+2' });
    expect(c.skills.deception).toEqual({ proficient: false, value: '-1' });
    expect(c.skills.athletics).toEqual({ proficient: false, value: '+1' });
    expect(Object.keys(c.savingThrows)).toHaveLength(6);
    expect(c.savingThrows.dexterity).toEqual({ proficient: true, value: '+5' });
    expect(c.savingThrows.wisdom).toEqual({ proficient: false, value: '+2' });
    expect(c.proficiencyBonus).toBe('+2');
  });

  it('counts proficiency twice for an expertise skill', () => {
    const c = deriveStats({
      ...ranger(),
      skills: { stealth: { proficient: true, value: '', bonus: 2 } },
    });
    expect(c.skills.stealth).toEqual({ proficient: true, value: '+7', bonus: 2 });
  });

  it('uses the total level across classes for the proficiency bonus', () => {
    const c = deriveStats({
      ...ranger(),
      classes: [
        { name: 'Ranger', subclass: 'Hunter', level: 3 },
        { name: 'Rogue', subclass: '', level: 2 },
      ],
    });
    expect(c.proficiencyBonus).toBe('+3');
    expect(c.skills.stealth.value).toBe('+6');
  });

  it('adds an initiative bonus to the DEX modifier', () => {
    expect(deriveStats(ranger()).initiative).toBe('+3');
    expect(deriveStats({ ...ranger(), initiativeBonus: 5 }).initiative).toBe('+8');
  });

  it('sets spell DC and attack only when a casting ability is named', () => {
    const wis = deriveStats({ ...ranger(), spellcastingAbility: 'WIS' });
    expect(wis.spellSaveDC).toBe('12');
    expect(wis.spellAttackBonus).toBe('+4');
    expect(deriveStats({ ...ranger(), spellcastingAbility: 'Wisdom' }).spellSaveDC).toBe('12');
    const none = deriveStats({
      ...ranger(),
      spellcastingAbility: '',
      spellSaveDC: '99',
      spellAttackBonus: '+9',
    });
    expect(none.spellSaveDC).toBe('99');
    expect(none.spellAttackBonus).toBe('+9');
  });

  it('adds Jack of All Trades to the skills a Bard of level 2+ lacks', () => {
    const bard = (level: number) =>
      deriveStats<CharacterData>({
        ...ranger(),
        classes: [{ name: 'Bard', subclass: '', level }],
        skills: { stealth: { proficient: true, value: '' } },
      });
    expect(bard(3).skills.perception.value).toBe('+3'); // WIS +2, half of PB +2
    expect(bard(3).skills.stealth.value).toBe('+5'); // proficient: no extra
    expect(bard(3).savingThrows.wisdom.value).toBe('+2'); // saves aren't ability checks
    expect(bard(1).skills.perception.value).toBe('+2');
  });

  it('does not mutate its input', () => {
    const input = ranger();
    const before = structuredClone(input);
    deriveStats(input);
    expect(input).toEqual(before);
  });
});

describe('preserveImpliedBonuses', () => {
  it('keeps expertise baked into an old value across a level change', () => {
    // Level 3, DEX 16 (+3), PB +2: proficient stealth would be +5, so +7 implies +2 extra.
    const old: CharacterData = {
      ...ranger(),
      skills: { stealth: { proficient: true, value: '+7' } },
    };
    const kept = preserveImpliedBonuses(old);
    expect(kept.skills.stealth.bonus).toBe(2);

    const levelled = deriveStats({
      ...kept,
      classes: [{ name: 'Ranger', subclass: 'Hunter', level: 5 }],
    });
    expect(levelled.skills.stealth.value).toBe('+8'); // +3 DEX, +3 PB, +2 kept bonus
  });

  it('leaves values that ability and proficiency explain alone', () => {
    const kept = preserveImpliedBonuses(ranger());
    expect(kept.skills.stealth.bonus).toBeUndefined();
    expect(kept.savingThrows.dexterity.bonus).toBeUndefined();
  });

  it('does not keep Jack of All Trades as a bonus, so it is not added twice', () => {
    const bard: CharacterData = {
      ...ranger(),
      classes: [{ name: 'Bard', subclass: '', level: 3 }],
      skills: { perception: { proficient: false, value: '+3' } },
    };
    const kept = preserveImpliedBonuses(bard);
    expect(kept.skills.perception.bonus).toBeUndefined();
    expect(deriveStats(kept).skills.perception.value).toBe('+3');
  });
});

describe('initiative', () => {
  it.each(INITIATIVE)('%s', (_situation, dexterity, initiative, bonus, total) => {
    const character = withInitiative(dexterity, initiative, bonus);
    const before = structuredClone(character);
    expect(initiativeOf(character)).toBe(total);
    expect(initiativeOf(deriveStats(preserveImpliedBonuses(character)))).toBe(total);
    expect(initiativeOf(syncInitiative(character))).toBe(total);
    expect(character).toEqual(before);
  });

  it('is the Dexterity modifier when the saved number is missing', () => {
    const character: Partial<CharacterData> = withInitiative('14', '');
    delete character.initiative;
    expect(initiativeOf(character as CharacterData)).toBe(2);
  });

  it.each([
    ['+9', 9],
    ['9', 9],
    ['-3', -3],
    ['', 0],
    ['+', 0],
    ['abc', 0],
  ])('typing %j keeps the text and sets the bonus', (text, bonus) => {
    const typed = setInitiative(withInitiative('10', '+5', 5), text);
    expect(typed).toMatchObject({ initiative: text, initiativeBonus: bonus });
    expect(initiativeOf(typed)).toBe(bonus);
  });

  it('follows Dexterity and keeps the bonus, whatever is typed on the way', () => {
    let character = syncInitiative(withInitiative('10', '+5'));
    for (const text of ['1', '', '1', '14']) character = setDexterity(character, text);
    expect(character).toMatchObject({ dexterity: '14', initiative: '+7', initiativeBonus: 5 });
  });

  it('keeps an initiative set below the Dexterity modifier', () => {
    const lowered = setInitiative(withInitiative('14', '+2'), '0');
    expect(initiativeOf(lowered)).toBe(0);
    expect(initiativeOf(setDexterity(lowered, '16'))).toBe(1);
  });
});
