import { describe, expect, it } from 'vitest';
import type { CharacterClass, CharacterData } from '~/types/character';
import {
  applyChoices,
  finishLevelUp,
  grantsAdvancement,
  hitPointResult,
  KNOWN_CLASSES,
  parseAnswers,
  parseChoices,
  pruneChoices,
  requirementProblems,
  resolveChoices,
  subclassDue,
  validateChoices,
  type Answer,
  type FeatChoice,
  type LevelUpChoices,
} from '~/utils/levelUpRules';
import { levelUpStart } from '~/utils/levelUpStart';
import { sampleCharacter } from './fixtures/sampleCharacter';

const cls = (name: string, level: number, subclass = 'Chosen'): CharacterClass => ({
  name,
  level,
  subclass,
});

/** A character with 10 in every score, 44 hit points and no features. */
const hero = (classes: CharacterClass[], extra: Partial<CharacterData> = {}): CharacterData => ({
  ...sampleCharacter,
  strength: '10',
  dexterity: '10',
  constitution: '10',
  intelligence: '10',
  wisdom: '10',
  charisma: '10',
  hitPointMaximum: '44',
  currentHitPoints: '44',
  features: [],
  classes,
  ...extra,
});

const choose = (c: CharacterData, extra: Partial<LevelUpChoices> = {}): LevelUpChoices => ({
  ...levelUpStart(c).choices,
  ...extra,
});

const feat = (name: string | null, extra: Partial<FeatChoice> = {}): FeatChoice => ({
  name,
  increase: null,
  epicBoon: false,
  ...extra,
});

const problems = (c: CharacterData, extra: Partial<LevelUpChoices> = {}) =>
  validateChoices(c, choose(c, extra)).map((p) => p.field);

const level = (c: CharacterData, extra: Partial<LevelUpChoices> = {}, answers: Answer[] = []) => {
  const resolved = resolveChoices(c, choose(c, extra), answers);
  expect(validateChoices(c, resolved.choices)).toEqual([]);
  return applyChoices(c, resolved);
};

describe('the levels that grant an ASI or feat', () => {
  const expected = (name: string) => {
    if (name === 'Fighter') return [4, 6, 8, 12, 14, 16, 19];
    if (name === 'Rogue') return [4, 8, 10, 12, 16, 19];
    return [4, 8, 12, 16, 19];
  };
  it.each([...KNOWN_CLASSES, 'Blood Hunter'])('%s', (name) => {
    const levels = Array.from({ length: 20 }, (_, i) => i + 1);
    expect(levels.filter((l) => grantsAdvancement(name, l))).toEqual(expected(name));
    expect(levels.filter((l) => grantsAdvancement(` ${name.toUpperCase()} `, l))).toEqual(
      expected(name),
    );
  });

  it('go by class level, not total level', () => {
    const fighter = hero([cls('Fighter', 3)], { strength: '13', dexterity: '13' });
    expect(problems(fighter, { target: { newClass: 'Rogue' } })).toEqual([]);
    expect(problems(fighter)).toEqual(['advancement']);
  });
});

describe('the levels that grant a subclass', () => {
  it.each([
    ['Cleric', 1],
    ['Sorcerer', 1],
    ['Warlock', 1],
    ['Druid', 2],
    ['Wizard', 2],
    ['Fighter', 3],
  ])('%s: 3 under 2024, %i under 2014', (name, early) => {
    const levels = [1, 2, 3, 4];
    expect(levels.filter((l) => subclassDue(name, l, '2024'))).toEqual([3]);
    expect(levels.filter((l) => subclassDue(name, l, '2014'))).toEqual([early]);
  });
});

describe('multiclass requirements', () => {
  const unmet = (from: string, to: string, scores: Partial<CharacterData>) => {
    const c = hero([cls(from, 4)], scores);
    return requirementProblems(c, choose(c, { target: { newClass: to } }));
  };

  it.each([
    ['Barbarian', ['Barbarian needs Strength 13']],
    ['Bard', ['Bard needs Charisma 13']],
    ['Cleric', ['Cleric needs Wisdom 13']],
    ['Druid', ['Druid needs Wisdom 13']],
    ['Fighter', ['Fighter needs Strength or Dexterity 13']],
    ['Monk', ['Monk needs Dexterity 13', 'Monk needs Wisdom 13']],
    ['Paladin', ['Paladin needs Strength 13', 'Paladin needs Charisma 13']],
    ['Ranger', ['Ranger needs Dexterity 13', 'Ranger needs Wisdom 13']],
    ['Rogue', ['Rogue needs Dexterity 13']],
    ['Sorcerer', ['Sorcerer needs Charisma 13']],
    ['Warlock', ['Warlock needs Charisma 13']],
    ['Artificer', ['Artificer needs Intelligence 13']],
  ])('%s', (name, expected) => {
    // A Wizard with INT 13 meets its own requirement, except for Artificer's shared one.
    const intelligence = name === 'Artificer' ? '12' : '13';
    const own = name === 'Artificer' ? ['Wizard needs Intelligence 13'] : [];
    expect(unmet('Wizard', name, { intelligence }).unmet).toEqual([...expected, ...own]);
  });

  it('accepts either ability for Fighter', () => {
    const intelligence = '13';
    expect(unmet('Wizard', 'Fighter', { intelligence, dexterity: '13' }).unmet).toEqual([]);
    expect(unmet('Wizard', 'Fighter', { intelligence, strength: '13' }).unmet).toEqual([]);
  });

  it('checks the current classes too', () => {
    expect(unmet('Paladin', 'Wizard', { intelligence: '15', strength: '15' }).unmet).toEqual([
      'Paladin needs Charisma 13',
    ]);
  });

  it("says when it can't check a class", () => {
    expect(unmet('Fighter', 'Blood Hunter', { strength: '15' })).toEqual({
      unmet: [],
      unknown: ['Blood Hunter'],
    });
  });

  it('is only about adding a class', () => {
    const c = hero([cls('Fighter', 4)]);
    expect(requirementProblems(c, choose(c)).unmet).toEqual([]);
  });

  it('blocks until the DM allows it, without house rules', () => {
    const c = hero([cls('Fighter', 4)]);
    const target = { newClass: 'Wizard' };
    expect(problems(c, { target })).toEqual(['requirements']);
    expect(problems(c, { target, requirementsWaived: true })).toEqual([]);
  });
});

describe('validateChoices', () => {
  const fighter3 = hero([cls('Fighter', 3)]);
  const fighter4 = hero([cls('Fighter', 4)]);
  const asi = (points: Record<string, number>) =>
    problems(fighter3, { advancement: { kind: 'asi', asi: points } });

  it('stops at total level 20', () => {
    expect(
      problems(hero([cls('Fighter', 10), cls('Rogue', 10)]), { target: { index: 0 } }),
    ).toEqual(['class']);
  });

  it('needs a class that exists, or a new name', () => {
    expect(problems(fighter4, { target: null })).toEqual(['class']);
    expect(problems(fighter4, { target: { index: 1 } })).toEqual(['class']);
    expect(problems(fighter4, { target: { newClass: '  ' } })).toEqual(['class']);
    expect(
      problems(fighter4, { target: { newClass: 'fighter' }, requirementsWaived: true }),
    ).toEqual(['class']);
  });

  it('needs the hit die of every unrecognized class', () => {
    const c = hero([cls('Blood Hunter', 4), cls('Fighter', 1)]);
    expect(problems(c, { target: { index: 1 } })).toEqual(['hitDie:blood hunter']);
    expect(problems(c, { target: { index: 1 }, hitDice: { 'blood hunter': 7 } })).toEqual([
      'hitDie:blood hunter',
    ]);
    expect(problems(c, { target: { index: 1 }, hitDice: { 'blood hunter': 10 } })).toEqual([]);
  });

  it.each([[0], [11], [1.5], [null], [NaN]])('rejects a roll of %j on a d10', (roll) => {
    expect(problems(fighter4, { hp: { method: 'roll', roll } })).toEqual(['hp']);
  });
  it.each([[1], [10]])('accepts a roll of %i on a d10', (roll) => {
    expect(problems(fighter4, { hp: { method: 'roll', roll } })).toEqual([]);
  });

  it('takes an ASI or feat exactly when the level grants one', () => {
    expect(problems(fighter3)).toEqual(['advancement']);
    expect(asi({ strength: 2 })).toEqual([]);
    expect(problems(fighter4, { advancement: { kind: 'asi', asi: { strength: 2 } } })).toEqual([
      'advancement',
    ]);
  });

  it('checks the points of an ASI', () => {
    expect(asi({ strength: 1, wisdom: 1 })).toEqual([]);
    expect(asi({ strength: 1 })).toEqual(['advancement']);
    expect(asi({ strength: 2, wisdom: 1 })).toEqual(['advancement']);
    expect(asi({ strength: 3, wisdom: -1 })).toEqual(['advancement']);
  });

  it('stops scores at 20', () => {
    const strong = hero([cls('Fighter', 3)], { strength: '19' });
    const advancement = { kind: 'asi' as const, asi: { strength: 2 } };
    expect(problems(strong, { advancement })).toEqual(['advancement']);
    const both = {
      kind: 'both' as const,
      asi: { strength: 1, wisdom: 1 },
      feat: feat('Athlete', { increase: { ability: 'strength', amount: 1 } }),
    };
    expect(problems(strong, { advancement: both, houseRules: true })).toEqual(['advancement']);
  });

  it('allows an Epic Boon only at class level 19 under 2024, up to 30', () => {
    const c = hero([cls('Fighter', 18)], { strength: '20' });
    const boon = feat('Boon of Fate', {
      epicBoon: true,
      increase: { ability: 'strength', amount: 1 },
    });
    const advancement = { kind: 'feat' as const, feat: boon };
    expect(problems(c, { advancement })).toEqual([]);
    expect(problems(c, { advancement, edition: '2014' })).toEqual(['advancement']);
    expect(problems(fighter3, { advancement })).toEqual(['advancement']);
    expect(problems({ ...c, strength: '30' }, { advancement })).toEqual(['advancement']);
    expect(
      problems(c, { advancement: { kind: 'feat', feat: { ...boon, epicBoon: false } } }),
    ).toEqual(['advancement']);
  });

  it('needs a feat name, or a request for suggestions', () => {
    expect(problems(fighter3, { advancement: { kind: 'feat', feat: feat(' ') } })).toEqual([
      'advancement',
    ]);
    expect(problems(fighter3, { advancement: { kind: 'feat', feat: feat(null) } })).toEqual([]);
  });

  it('needs house rules for both, and for a DM bonus', () => {
    const both = { kind: 'both' as const, asi: { strength: 2 }, feat: feat('Alert') };
    expect(problems(fighter3, { advancement: both })).toEqual(['advancement']);
    expect(problems(fighter3, { advancement: both, houseRules: true })).toEqual([]);
    const dmBonus = { kind: 'feat' as const, feat: feat('Lucky') };
    expect(problems(fighter4, { dmBonus })).toEqual(['dmBonus']);
    expect(problems(fighter4, { dmBonus, houseRules: true })).toEqual([]);
  });

  it('asks for scores and hit points it cannot read', () => {
    const c = hero([cls('Fighter', 4)], { constitution: '', hitPointMaximum: '?' });
    expect(problems(c)).toEqual(['fix:constitution', 'fix:hitPointMaximum']);
    const fixes = { constitution: 14, hitPointMaximum: 40 };
    expect(problems(c, { fixes })).toEqual([]);
    const after = level(c, { fixes });
    expect(after.constitution).toBe('14');
    expect(after.hitPointMaximum).toBe('48');
  });

  it('limits the notes', () => {
    expect(problems(fighter4, { notes: 'x'.repeat(2000) })).toEqual([]);
    expect(problems(fighter4, { notes: 'x'.repeat(2001) })).toEqual(['notes']);
  });
});

describe('hit points', () => {
  const after = (c: CharacterData, extra: Partial<LevelUpChoices> = {}) =>
    hitPointResult(c, choose(c, extra))!.after - 44;
  const toughness = (name: string) => [{ name, description: '' }];

  it('adds the average or the roll, and the Constitution modifier', () => {
    const c = hero([cls('Fighter', 4)], { constitution: '14' });
    expect(after(c)).toBe(8);
    expect(after(c, { hp: { method: 'roll', roll: 3 } })).toBe(5);
  });

  it('counts a higher Constitution modifier for earlier levels', () => {
    const c = hero([cls('Fighter', 5)], { constitution: '15' });
    const advancement = { kind: 'asi' as const, asi: { constitution: 1, strength: 1 } };
    expect(after(c, { advancement })).toBe(14);
  });

  it('adds at least 1', () => {
    const c = hero([cls('Wizard', 4)], { constitution: '1' });
    expect(after(c, { hp: { method: 'roll', roll: 1 } })).toBe(1);
  });

  it('knows Tough, held or new', () => {
    const c = hero([cls('Fighter', 4)], { features: toughness('Tough (Feat)') });
    expect(after(c)).toBe(6 + 2);
    const fresh = hero([cls('Fighter', 3)]);
    expect(after(fresh, { advancement: { kind: 'feat', feat: feat('tough') } })).toBe(6 + 8);
  });

  it('knows Dwarven Toughness, and Draconic Resilience for Sorcerer levels only', () => {
    expect(after(hero([cls('Fighter', 4)], { features: toughness('Dwarven Toughness') }))).toBe(7);
    const c = hero([cls('Sorcerer', 4), cls('Fighter', 1)], {
      features: toughness('Draconic Resilience'),
    });
    expect(after(c, { target: { index: 0 } })).toBe(4 + 1);
    expect(after(c, { target: { index: 1 } })).toBe(6);
  });

  it("uses the player's own bonus instead", () => {
    const c = hero([cls('Fighter', 4)], { features: toughness('Tough') });
    expect(after(c, { hpBonus: 0 })).toBe(6);
    expect(after(c, { hpBonus: 5 })).toBe(11);
  });

  it('raises current hit points by the same amount', () => {
    const c = hero([cls('Fighter', 4)], { currentHitPoints: '10' });
    expect(level(c)).toMatchObject({ hitPointMaximum: '50', currentHitPoints: '16' });
    expect(level({ ...c, currentHitPoints: '' }).currentHitPoints).toBe('50');
  });
});

describe('applyChoices', () => {
  it('levels the chosen class and keeps the rest', () => {
    const c = hero([{ ...cls('Fighter', 4), description: 'Swords.' }, cls('Rogue', 1, '')]);
    const copy = structuredClone(c);
    const after = level(c, { target: { index: 1 } });
    expect(after.classes).toEqual([
      { ...cls('Fighter', 4), description: 'Swords.' },
      cls('Rogue', 2, ''),
    ]);
    expect(after.hitDice).toBe('4d10 + 2d8');
    expect(after.rulesEdition).toBe('2024');
    expect(after.equipment).toBe(c.equipment);
    expect(c).toEqual(copy);
  });

  it('adds a homebrew class with its hit die', () => {
    const after = level(hero([cls('Fighter', 4)], { strength: '13' }), {
      target: { newClass: ' Blood Hunter ' },
      hitDice: { 'blood hunter': 12 },
    });
    expect(after.classes?.[1]).toEqual({
      name: 'Blood Hunter',
      subclass: '',
      level: 1,
      hitDie: 12,
    });
    expect(after.hitDice).toBe('4d10 + 1d12');
    expect(after.hitPointMaximum).toBe('51');
  });

  it('applies both increases and the DM bonus in order', () => {
    const after = level(hero([cls('Fighter', 3)], { strength: '16' }), {
      houseRules: true,
      advancement: {
        kind: 'both',
        asi: { strength: 2 },
        feat: feat('Athlete', { increase: { ability: 'strength', amount: 1 } }),
      },
      dmBonus: { kind: 'asi', asi: { strength: 1, wisdom: 1 } },
    });
    expect(after).toMatchObject({ strength: '20', wisdom: '11' });
  });

  it.each([
    ['Barbarian', '2014', { strength: '24', constitution: '20' }],
    ['Barbarian', '2024', { strength: '25', constitution: '20' }],
    ['Monk', '2024', { dexterity: '14', wisdom: '14', strength: '22' }],
    ['Monk', '2014', { dexterity: '10', wisdom: '10', strength: '22' }],
  ] as const)('raises the scores of a level 20 %s under %s', (name, edition, expected) => {
    const c = hero([cls(name, 19)], { strength: '22', constitution: '16' });
    const after = level(c, { edition });
    expect(after).toMatchObject(expected);
    if (name === 'Barbarian') {
      // CON 16 → 20: 7 + 5, and 2 more for each of 19 levels.
      expect(after.hitPointMaximum).toBe(String(44 + 12 + 38));
    }
  });
});

describe('answers', () => {
  const answer = (kind: Answer['kind'], text: string, extra: Partial<Answer> = {}): Answer => ({
    kind,
    question: '?',
    answer: [text],
    ...extra,
  });

  it('fill the open feats in order, with their increases', () => {
    const c = hero([cls('Fighter', 3)]);
    const choices = choose(c, {
      houseRules: true,
      advancement: { kind: 'feat', feat: feat(null) },
      dmBonus: { kind: 'feat', feat: feat(null) },
    });
    expect(resolveChoices(c, choices, []).openFeats).toHaveLength(2);
    const one = [
      answer('feat', 'Athlete', { increase: { ability: 'strength' as const, amount: 1 } }),
    ];
    expect(resolveChoices(c, choices, one).openFeats).toHaveLength(1);
    const both = resolveChoices(c, choices, [...one, answer('feat', 'Lucky')]);
    expect(both.openFeats).toHaveLength(0);
    expect(both.choices.dmBonus).toMatchObject({ feat: { name: 'Lucky' } });
    expect(applyChoices(c, both).strength).toBe('11');
    expect(choices.dmBonus).toMatchObject({ feat: { name: null } });
  });

  it('set the subclass, unless there is one already', () => {
    const c = hero([cls('Fighter', 2, '')]);
    expect(resolveChoices(c, choose(c), []).subclassOpen).toBe(true);
    const picked = resolveChoices(c, choose(c), [answer('subclass', 'Champion')]);
    expect(picked.subclassOpen).toBe(false);
    expect(applyChoices(c, picked).classes?.[0]).toMatchObject({ subclass: 'Champion', level: 3 });

    const has = hero([cls('Fighter', 2, 'Samurai')]);
    const kept = resolveChoices(has, choose(has), [answer('subclass', 'Champion')]);
    expect(applyChoices(has, kept).classes?.[0].subclass).toBe('Samurai');
  });
});

describe('finishLevelUp', () => {
  it('adds a chosen feat the AI left out, once', () => {
    const c = hero([cls('Fighter', 3)]);
    const resolved = resolveChoices(
      c,
      choose(c, { advancement: { kind: 'feat', feat: feat('Alert') } }),
      [],
    );
    const merged = applyChoices(c, resolved);
    const expected = { name: 'Alert', description: '', category: 'feat' };
    expect(finishLevelUp(c, resolved, merged).features).toEqual([expected]);
    const described = { ...merged, features: [{ name: 'Feat: Alert', description: 'Quick.' }] };
    expect(finishLevelUp(c, resolved, described).features).toEqual(described.features);
  });

  it('counts Draconic Resilience that came with the subclass, unless the player set a bonus', () => {
    const c = hero([cls('Sorcerer', 2, '')]);
    const run = (extra: Partial<LevelUpChoices>) => {
      const resolved = resolveChoices(c, choose(c, extra), []);
      const merged = applyChoices(c, resolved);
      const features = [{ name: 'Draconic Resilience', description: '' }];
      return finishLevelUp(c, resolved, { ...merged, features });
    };
    expect(run({})).toMatchObject({ hitPointMaximum: '51', currentHitPoints: '51' }); // 4 + 3
    expect(run({ hpBonus: 0 }).hitPointMaximum).toBe('48');
  });
});

describe('pruneChoices', () => {
  const c = hero([cls('Fighter', 18), cls('Rogue', 1)]);
  const boon = { kind: 'feat' as const, feat: feat('Boon of Fate', { epicBoon: true }) };
  const base = choose(c, { target: { index: 0 }, advancement: boon, notes: 'Keep.' });

  it('keeps what still applies', () => {
    expect(pruneChoices(c, base)).toEqual(base);
  });

  it('drops an Epic Boon under 2014, and a choice the class does not grant', () => {
    expect(pruneChoices(c, { ...base, edition: '2014' })).toMatchObject({
      advancement: null,
      notes: 'Keep.',
    });
    expect(pruneChoices(c, { ...base, target: { index: 1 } }).advancement).toBeNull();
  });

  it('drops house-rule choices when the switch goes off', () => {
    const asi = { strength: 2 };
    const choices = choose(c, {
      target: { index: 0 },
      houseRules: false,
      advancement: { kind: 'both', asi, feat: feat('Alert') },
      dmBonus: { kind: 'asi', asi },
    });
    expect(pruneChoices(c, choices)).toMatchObject({ advancement: null, dmBonus: null });
  });
});

describe('reading posted values', () => {
  const c = hero([cls('Fighter', 3)]);

  it('gives back complete choices as they were', () => {
    const choices = choose(c, {
      advancement: {
        kind: 'feat',
        feat: feat('Athlete', { increase: { ability: 'strength', amount: 1 } }),
      },
      hp: { method: 'roll', roll: 4 },
      hpBonus: 2,
      notes: 'Hi',
    });
    expect(parseChoices(JSON.parse(JSON.stringify(choices)))).toEqual(choices);
  });

  it.each([[null], [undefined], ['x'], [[]], [5]])('is null for %j', (input) => {
    expect(parseChoices(input)).toBeNull();
  });

  it.each([
    [{}],
    [{ target: 'x', hp: 4, fixes: [], hitDice: null, notes: 3, advancement: 'asi' }],
    [{ target: { index: 0 }, hp: { method: 'average' }, advancement: { kind: 'asi', asi: [9] } }],
    [{ target: { index: 0 }, hp: { method: 'average' }, advancement: { kind: 'feat' } }],
    [
      {
        target: { index: 0 },
        hp: { method: 'average' },
        advancement: { kind: 'feat', feat: { name: 'X', increase: 'strength' } },
      },
    ],
    [
      {
        target: { index: 0 },
        hp: { method: 'average' },
        hpBonus: '9',
        advancement: { kind: 'feat', feat: { name: 'X' } },
      },
    ],
  ])('reports damaged choices without throwing: %j', (input) => {
    expect(validateChoices(c, parseChoices(input)!).length).toBeGreaterThan(0);
  });

  it('keeps several answers only for spells', () => {
    expect(
      parseAnswers([
        { kind: 'spells', question: 'Q', answer: [' Shield ', 'Sleep', 4, ''] },
        { kind: 'subclass', question: 'Q', answer: ['Thief', 'Assassin'] },
        { kind: 'nonsense', answer: ['x'] },
        { kind: 'other', answer: [] },
        null,
      ]),
    ).toEqual([
      { kind: 'spells', question: 'Q', answer: ['Shield', 'Sleep'] },
      { kind: 'subclass', question: 'Q', answer: ['Thief'] },
      { kind: 'other', question: '', answer: ['x'] },
    ]);
    expect(parseAnswers('x')).toEqual([]);
  });
});
