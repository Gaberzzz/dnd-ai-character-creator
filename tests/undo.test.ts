import { describe, expect, it } from 'vitest';
import type { CharacterData } from '~/types/character';
import { endConcentration, resolveSave } from '~/utils/concentration';
import { applyDeathSave, reviveToDying, setDeathSaves, setStable } from '~/utils/lifeState';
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
} from '~/utils/playChanges';
import { editsBreakUndo, recordChange, sealNewest, undoChange, type UndoEntry } from '~/utils/undo';
import { sampleCaster } from './fixtures/sampleCaster';

type Change = (c: CharacterData) => CharacterData;

const caster = (changes: Partial<CharacterData> = {}): CharacterData => ({
  ...sampleCaster,
  hitPointMaximum: '60',
  currentHitPoints: '45',
  temporaryHitPoints: '10',
  ...changes,
});
const down = (successes = 0, failures = 0) =>
  caster({
    currentHitPoints: '0',
    temporaryHitPoints: '0',
    ...(successes + failures > 0 && { deathSaves: { successes, failures } }),
  });
const holding = (saves?: number[]) =>
  caster({ concentratingOn: { spell: 'Fly', level: 3, ...(saves && { saves }) } });
const bless = { ...sampleCaster.spells[0], name: 'Bless', level: '1', concentration: true };
const record = (before: CharacterData, change: Change, list: UndoEntry[] = [], key?: string) =>
  recordChange(list, 'change', before, change(before), key);

describe('undoing one change', () => {
  const cases: [string, CharacterData, Change][] = [
    ['damage', caster(), (c) => applyDamage(c, 7)],
    ['damage through temporary HP', caster(), (c) => applyDamage(c, 50)],
    ['damage to 0', caster(), (c) => applyDamage(c, 60)],
    ['an outright death', caster(), (c) => applyDamage(c, 500)],
    ['damage at 0', down(1, 1), (c) => applyDamage(c, 5, true)],
    ['damage while stable', down(3, 0), (c) => applyDamage(c, 5)],
    ['healing', caster(), (c) => applyHealing(c, 5)],
    ['healing at 0', down(1, 2), (c) => applyHealing(c, 5)],
    ['temporary HP', caster(), (c) => setTempHp(c, 3)],
    ['a death save', down(), (c) => applyDeathSave(c, 12)],
    ['a death save of 20', down(2, 2), (c) => applyDeathSave(c, 20)],
    ['a mark by hand', down(1, 0), (c) => setDeathSaves(c, 0, 0)],
    ['stable by hand', down(1, 2), (c) => setStable(c, true)],
    ['not dead by hand', down(0, 3), reviveToDying],
    ['a slot', caster(), (c) => changeSpellSlot(c, '1', 1)],
    ['a pact slot', caster(), (c) => changeSpellSlot(c, 'warlock', 1)],
    ['a sorcery point', caster(), (c) => changeSorceryPoints(c, 1)],
    ['a hit die', caster(), (c) => spendHitDie(c, 6, 4)],
    ['a cast', caster(), (c) => castSpell(c, bless, { kind: 'slot', key: '1' })],
    ['a cast that ends another', holding([5]), (c) => castSpell(c, bless, { kind: 'free' })],
    ['a hit while concentrating', holding([5]), (c) => applyDamage(c, 7)],
    ['a hit to 0 while concentrating', holding([5]), (c) => applyDamage(c, 60)],
    ['a save that was passed', holding([5, 30]), (c) => resolveSave(c, true)],
    ['a save that was failed', holding([5, 30]), (c) => resolveSave(c, false)],
    ['ending concentration', holding(), endConcentration],
    ['a long rest while concentrating', holding([5]), longRest],
    [
      'a long rest',
      { ...down(1, 2), exhaustion: 1, usedSpellSlots: { '1': 2 }, spentHitDice: { '6': 1 } },
      longRest,
    ],
  ];

  it.each(cases)('gives back exactly the character before %s', (_name, before, change) => {
    const after = change(before);
    expect(after).not.toEqual(before);
    const [entry] = record(before, change);
    expect(entry.label).toBe('change');
    expect(undoChange(after, entry)).toStrictEqual(before);
  });

  it('leaves everything else alone', () => {
    const before = caster();
    const [entry] = record(before, (c) => applyDamage(c, 50));
    const since = toggleCondition(
      { ...applyDamage(before, 50), characterName: 'Renamed' },
      'poisoned',
    );
    expect(undoChange(since, entry)).toStrictEqual({
      ...before,
      characterName: 'Renamed',
      conditions: ['poisoned'],
    });
  });

  it('gives exhaustion back unless it was set by hand since', () => {
    const before = caster({ exhaustion: 3 });
    const [entry] = record(before, longRest);
    const rested = longRest(before);
    expect(undoChange(rested, entry).exhaustion).toBe(3);
    const byHand = undoChange(setExhaustion(rested, 5), entry);
    expect([byHand.exhaustion, byHand.currentHitPoints]).toEqual([5, '45']);
  });
});

describe('the list', () => {
  it('has no entry for a change that changed nothing', () => {
    const rested = caster({ currentHitPoints: '60', temporaryHitPoints: '' });
    delete rested.usedSpellSlots;
    delete rested.spentHitDice;
    delete rested.usedSorceryPoints;
    for (const change of [longRest, (c: CharacterData) => applyHealing(c, 5)]) {
      expect(record(rested, change)).toEqual([]);
    }
    expect(record({ ...rested, usedSpellSlots: { '1': 0 } }, longRest)).toEqual([]);
  });

  it('keeps the last 10, newest first', () => {
    let c = caster();
    const start = c;
    let list: UndoEntry[] = [];
    for (let i = 1; i <= 12; i++) {
      list = recordChange(list, `${i}`, c, applyDamage(c, 1));
      c = applyDamage(c, 1);
    }
    expect(list.map((e) => e.label)).toEqual(['12', '11', '10', '9', '8', '7', '6', '5', '4', '3']);
    for (const entry of list) c = undoChange(c, entry);
    expect(c).toStrictEqual(applyDamage(applyDamage(start, 1), 1));
  });

  it('joins typing into one entry, until it is sealed', () => {
    const start = caster();
    const one = setTempHp(start, 1);
    const twelve = setTempHp(one, 12);
    let list = recordChange([], 'temporary HP', start, one, 'temp');
    list = recordChange(list, 'temporary HP', one, twelve, 'temp');
    expect(list).toHaveLength(1);
    expect(undoChange(twelve, list[0])).toStrictEqual(start);

    const sealed = recordChange(sealNewest(list), 'x', twelve, setTempHp(twelve, 2), 'temp');
    expect(sealed).toHaveLength(2);
    expect(recordChange(list, 'x', twelve, setTempHp(twelve, 10), 'temp')).toEqual([]);
  });
});

describe('editsBreakUndo', () => {
  const before = caster();
  it.each([
    ['current HP', { currentHitPoints: '44' }],
    ['maximum HP', { hitPointMaximum: '61' }],
    ['temporary HP', { temporaryHitPoints: '' }],
    ['a class level', { classes: [{ name: 'Wizard', subclass: '', level: 1 }] }],
  ])('is true for %s', (_name, change) => {
    expect(editsBreakUndo(before, { ...before, ...change })).toBe(true);
  });

  it('is false for anything else', () => {
    const copy = structuredClone(before);
    expect(editsBreakUndo(before, { ...copy, characterName: 'X', armorClass: '20' })).toBe(false);
    const described = copy.classes!.map((c) => ({ ...c, description: 'New' }));
    expect(editsBreakUndo(before, { ...copy, classes: described })).toBe(false);
  });
});
