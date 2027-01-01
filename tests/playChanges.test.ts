import { describe, expect, it } from 'vitest';
import type { CharacterData } from '~/types/character';
import {
  applyDamage,
  applyHealing,
  castSpell,
  changeSorceryPoints,
  changeSpellSlot,
  longRest,
  setExhaustion,
  setTempHp,
  spendHitDie,
  toggleCondition,
  toggleInspiration,
} from '~/utils/playChanges';
import { applyDeathSave, lifeState } from '~/utils/lifeState';
import type { Spell } from '~/utils/spellRolls';
import { sampleCaster } from './fixtures/sampleCaster';
import { sampleCharacter } from './fixtures/sampleCharacter';

const withHp = (current: string, temp = '0'): CharacterData =>
  Object.freeze({ ...sampleCharacter, currentHitPoints: current, temporaryHitPoints: temp });
const hp = (c: CharacterData) => [c.currentHitPoints, c.temporaryHitPoints];

describe('damage and healing', () => {
  it.each([
    ['without temporary hit points', '28', '0', 7, ['21', '0']],
    ['absorbed entirely', '28', '10', 7, ['28', '3']],
    ['absorbed in part', '28', '5', 7, ['26', '0']],
    ['past zero', '4', '2', 50, ['0', '0']],
    ['with a blank temporary value', '28', '', 7, ['21', '0']],
  ])('applies damage %s', (_case, current, temp, amount, expected) => {
    expect(hp(applyDamage(withHp(current, temp), amount))).toEqual(expected);
  });

  it('heals up to the maximum', () => {
    expect(hp(applyHealing(withHp('10'), 3))).toEqual(['13', '0']);
    expect(hp(applyHealing(withHp('27'), 30))).toEqual(['28', '0']);
  });

  it.each([0, -3, NaN])('ignores an amount of %s', (amount) => {
    const c = withHp('10', '2');
    expect(applyDamage(c, amount)).toBe(c);
    expect(applyHealing(c, amount)).toBe(c);
  });

  it.each([
    [5, '5'],
    [-2, '0'],
    [NaN, '0'],
    [3.9, '3'],
  ])('sets temporary hit points from %s to %s', (value, expected) => {
    expect(setTempHp(withHp('10'), value).temporaryHitPoints).toBe(expected);
  });
});

describe('resources', () => {
  it('spends a hit die and heals', () => {
    const once = spendHitDie(withHp('10'), 10, 6);
    const twice = spendHitDie(once, 10, 40);
    expect([once.currentHitPoints, once.spentHitDice]).toEqual(['16', { '10': 1 }]);
    expect([twice.currentHitPoints, twice.spentHitDice]).toEqual(['28', { '10': 2 }]);
  });

  it('keeps used spell slots between 0 and the total', () => {
    // The caster has 4 first-level slots and 2 pact slots.
    expect(changeSpellSlot(sampleCaster, '1', 1).usedSpellSlots).toEqual({ '1': 1 });
    expect(changeSpellSlot(sampleCaster, '1', 99).usedSpellSlots).toEqual({ '1': 4 });
    expect(changeSpellSlot(sampleCaster, '1', -1).usedSpellSlots).toEqual({ '1': 0 });
    expect(changeSpellSlot(sampleCaster, 'warlock', 99).usedSpellSlots).toEqual({ warlock: 2 });
  });

  it('keeps used sorcery points between 0 and the total', () => {
    const spent = changeSorceryPoints(sampleCaster, 2);
    expect(spent.usedSorceryPoints).toBe(2);
    expect(changeSorceryPoints(spent, -9).usedSorceryPoints).toBe(0);
    expect(changeSorceryPoints(sampleCaster, 999).usedSorceryPoints).toBeLessThan(20);
  });

  it('restores everything on a long rest', () => {
    const tired = {
      ...withHp('3', '4'),
      spentHitDice: { '10': 2 },
      usedSpellSlots: { '1': 2 },
      usedSorceryPoints: 3,
    };
    expect(longRest(tired)).toMatchObject({
      currentHitPoints: '28',
      temporaryHitPoints: '0',
      spentHitDice: {},
      usedSpellSlots: {},
      usedSorceryPoints: 0,
    });
  });
});

describe('at and past 0 hit points', () => {
  type Marks = CharacterData['deathSaves'];
  const marked = (successes: number, failures: number) => ({ successes, failures });
  const of30 = (current: string, temp = '0', deathSaves?: Marks, max = '30'): CharacterData =>
    Object.freeze({
      ...withHp(current, temp),
      hitPointMaximum: max,
      ...(deathSaves && { deathSaves }),
    });
  const outright = (successes = 0, failures = 0) => ({ successes, failures, outright: true });

  it.each([
    ['1 HP left', of30('10'), 9, false, ['1', '0'], 'up', undefined],
    ['just under the limit', of30('10'), 39, false, ['0', '0'], 'dying', undefined],
    ['at the limit', of30('10'), 40, false, ['0', '0'], 'dead', outright()],
    ['above the limit', of30('10'), 41, false, ['0', '0'], 'dead', outright()],
    ['just under, with temporary', of30('10', '5'), 44, false, ['0', '0'], 'dying', undefined],
    ['at the limit, with temporary', of30('10', '5'), 45, false, ['0', '0'], 'dead', outright()],
    ['a crit that reaches 0', of30('10'), 12, true, ['0', '0'], 'dying', undefined],
    ['dying', of30('0', '0', marked(1, 0)), 5, false, ['0', '0'], 'dying', marked(1, 1)],
    ['dying, crit', of30('0'), 5, true, ['0', '0'], 'dying', marked(0, 2)],
    ['two failures', of30('0', '0', marked(0, 2)), 5, false, ['0', '0'], 'dead', marked(0, 3)],
    ['two, crit', of30('0', '0', marked(0, 2)), 5, true, ['0', '0'], 'dead', marked(0, 3)],
    ['absorbed', of30('0', '8'), 5, false, ['0', '3'], 'dying', marked(0, 1)],
    ['stable', of30('0', '0', marked(3, 0)), 5, false, ['0', '0'], 'dying', marked(0, 1)],
    ['stable, crit', of30('0', '0', marked(3, 0)), 5, true, ['0', '0'], 'dying', marked(0, 2)],
    ['under, at 0', of30('0'), 29, false, ['0', '0'], 'dying', marked(0, 1)],
    ['limit at 0', of30('0', '0', marked(2, 1)), 30, false, ['0', '0'], 'dead', outright(2, 1)],
    ['limit, stable', of30('0', '0', marked(3, 0)), 30, false, ['0', '0'], 'dead', outright()],
    ['dead', of30('0', '0', marked(0, 3)), 99, true, ['0', '0'], 'dead', marked(0, 3)],
    ['no maximum', of30('0', '0', undefined, ''), 500, false, ['0', '0'], 'dying', marked(0, 1)],
    ['a maximum of 0', of30('5', '0', undefined, '0'), 500, false, ['0', '0'], 'dying', undefined],
    ['unreadable HP', of30('?'), 500, false, ['0', '0'], 'dying', undefined],
  ])('%s', (_case, before, amount, crit, expected, state, marks) => {
    const after = applyDamage(before, amount, crit);
    expect(hp(after)).toEqual(expected);
    expect(lifeState(after)).toBe(state);
    expect(after.deathSaves).toEqual(marks);
  });

  it.each([marked(1, 2), marked(3, 0), marked(0, 3), outright()])(
    'comes back from %j with any healing',
    (marks) => {
      const c = of30('0', '0', marks as Marks);
      for (const next of [applyHealing(c, 1), spendHitDie(c, 10, 1), longRest(c)]) {
        expect(lifeState(next)).toBe('up');
        expect(next).not.toHaveProperty('deathSaves');
      }
      expect(setTempHp(c, 5).deathSaves).toEqual(marks);
    },
  );
});

describe('conditions, exhaustion and Inspiration', () => {
  const c = withHp('10');

  it('switches conditions, in the order switched on', () => {
    const two = toggleCondition(toggleCondition(c, 'prone'), 'blinded');
    expect(two.conditions).toEqual(['prone', 'blinded']);
    const one = toggleCondition(two, 'prone');
    expect(one.conditions).toEqual(['blinded']);
    expect(toggleCondition(one, 'blinded')).toStrictEqual(c);
  });

  it('keeps exhaustion between 0 and 6', () => {
    expect(setExhaustion(c, 2).exhaustion).toBe(2);
    expect(setExhaustion(c, 9).exhaustion).toBe(6);
    expect(setExhaustion(setExhaustion(c, 2), -1)).toStrictEqual(c);
  });

  it('switches Inspiration', () => {
    expect(toggleInspiration(c).inspiration).toBe(true);
    expect(toggleInspiration(toggleInspiration(c))).toStrictEqual(c);
  });

  it('lowers only exhaustion on a long rest', () => {
    const tired = { ...c, exhaustion: 3, conditions: ['prone'], inspiration: true as const };
    const rested = longRest(tired);
    expect(rested).toMatchObject({ exhaustion: 2, conditions: ['prone'], inspiration: true });
    expect(longRest({ ...c, exhaustion: 1 })).not.toHaveProperty('exhaustion');
    expect(longRest(c)).not.toHaveProperty('exhaustion');
  });
});

describe('casting', () => {
  const spell = (level: number | string, changes: Partial<Spell> = {}): Spell => ({
    ...sampleCaster.spells[0],
    name: 'Test',
    level: String(level),
    concentration: false,
    ...changes,
  });
  /** Every level of slot, and pact slots of 5th level. */
  const archmage: CharacterData = Object.freeze({
    ...sampleCaster,
    classes: [
      { name: 'Wizard', subclass: '', level: 20 },
      { name: 'Warlock', subclass: '', level: 9 },
    ],
  });
  const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'warlock'];
  const levelOf = (key: string) => (key === 'warlock' ? 5 : Number(key));

  it('spends exactly the chosen slot, for every level', () => {
    for (let level = 1; level <= 9; level++) {
      for (const key of KEYS) {
        const after = castSpell(archmage, spell(level), { kind: 'slot', key });
        if (levelOf(key) < level) expect(after).toBe(archmage);
        else expect(after).toStrictEqual({ ...archmage, usedSpellSlots: { [key]: 1 } });
      }
    }
  });

  it('does nothing without that slot, or a level to compare it with', () => {
    const slot = (key: string) => ({ kind: 'slot' as const, key });
    const used = { ...archmage, usedSpellSlots: { '9': 1, warlock: 2 } };
    expect(castSpell(used, spell(1), slot('9'))).toBe(used);
    expect(castSpell(used, spell(1), slot('warlock'))).toBe(used);
    expect(castSpell(sampleCharacter, spell(1), slot('9'))).toBe(sampleCharacter);
    expect(castSpell(archmage, spell(''), slot('9'))).toBe(archmage);
  });

  it('spends nothing for a cantrip, a ritual or no slot', () => {
    expect(castSpell(archmage, spell(0), { kind: 'cantrip' })).toBe(archmage);
    expect(castSpell(archmage, spell(3), { kind: 'free' })).toBe(archmage);
    expect(castSpell(archmage, spell(3, { ritual: true }), { kind: 'ritual' })).toBe(archmage);
  });

  it('concentrates at the level of the slot, or else of the spell', () => {
    const bless = (changes: Partial<Spell> = {}) =>
      spell(1, { name: 'Bless', concentration: true, ritual: true, ...changes });
    const level = (c: CharacterData) => c.concentratingOn?.level;
    expect(castSpell(archmage, bless(), { kind: 'slot', key: '3' })).toStrictEqual({
      ...archmage,
      usedSpellSlots: { '3': 1 },
      concentratingOn: { spell: 'Bless', level: 3 },
    });
    expect(level(castSpell(archmage, bless(), { kind: 'slot', key: 'warlock' }))).toBe(5);
    expect(level(castSpell(archmage, bless(), { kind: 'ritual' }))).toBe(1);
    expect(level(castSpell(archmage, bless(), { kind: 'free' }))).toBe(1);
    const unknown = castSpell(archmage, bless({ level: '' }), { kind: 'free' });
    expect(unknown.concentratingOn).toStrictEqual({ spell: 'Bless' });
    const cantrip = castSpell(archmage, bless({ level: '0' }), { kind: 'cantrip' });
    expect(cantrip.concentratingOn).toStrictEqual({ spell: 'Bless' });
    // Only a ritual can be cast as one.
    const not = bless({ ritual: false });
    expect(castSpell(archmage, not, { kind: 'ritual' })).toBe(archmage);
  });

  it('replaces concentration only with a concentration spell', () => {
    const before = { ...archmage, concentratingOn: { spell: 'Fly', level: 3, saves: [30] } };
    const how = { kind: 'slot' as const, key: '1' };
    expect(castSpell(before, spell(1), how).concentratingOn).toBe(before.concentratingOn);
    const bless = spell(1, { name: 'Bless', concentration: true });
    expect(castSpell(before, bless, how).concentratingOn).toStrictEqual({
      spell: 'Bless',
      level: 1,
    });
    const down = { ...archmage, currentHitPoints: '0' };
    expect(castSpell(down, bless, how)).toStrictEqual({ ...down, usedSpellSlots: { '1': 1 } });
  });

  it('asks for a save with the full damage, also when temporary HP absorb it', () => {
    const c = { ...withHp('28', '10'), concentratingOn: { spell: 'Bless', level: 1 } };
    const hit = applyDamage(c, 7);
    expect([hp(hit), hit.concentratingOn?.saves]).toEqual([['28', '3'], [7]]);
    expect(applyDamage(hit, 20).concentratingOn?.saves).toEqual([7, 20]);
  });

  it('ends at 0 HP, on an outright death and on a long rest', () => {
    const c = { ...withHp('20'), concentratingOn: { spell: 'Bless', level: 1, saves: [5] } };
    for (const after of [applyDamage(c, 20), applyDamage(c, 500), longRest(c)]) {
      expect(after).not.toHaveProperty('concentratingOn');
    }
    expect(applyDamage(withHp('20'), 5)).not.toHaveProperty('concentratingOn');
    for (const after of [applyHealing(c, 5), setTempHp(c, 5), toggleCondition(c, 'stunned')]) {
      expect(after.concentratingOn).toEqual(c.concentratingOn);
    }
  });

  it('never concentrates below 1 HP, whatever happens', () => {
    const bless = spell(1, { name: 'Bless', concentration: true });
    const cast = (c: CharacterData) => castSpell(c, bless, { kind: 'free' });
    const changes: ((c: CharacterData) => CharacterData)[] = [
      cast,
      (c) => applyDamage(c, 1),
      (c) => applyDamage(c, 25),
      (c) => applyDamage(c, 999),
      (c) => applyHealing(c, 3),
      (c) => applyDeathSave(c, 20),
      (c) => applyDeathSave(c, 9),
      (c) => spendHitDie(c, 10, 2),
      (c) => setTempHp(c, 4),
      longRest,
    ];
    let states = [withHp('20'), withHp('0')].map((c) => cast(c));
    for (let depth = 0; depth < 3; depth++) {
      states = states.flatMap((c) => changes.map((change) => change(c)));
      for (const c of states) {
        if (c.concentratingOn) expect(lifeState(c)).toBe('up');
      }
    }
  });
});
