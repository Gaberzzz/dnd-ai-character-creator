import { describe, expect, it } from 'vitest';
import { applyLevelUp, completeDraft } from '~/utils/characterDraft';
import { sampleCharacter } from './fixtures/sampleCharacter';
import { levelUpChange, rangerDraft } from './fixtures/drafts';

describe('completeDraft', () => {
  it('builds a full character from the compact draft', () => {
    const c = completeDraft(rangerDraft);
    expect(Object.keys(c.skills)).toHaveLength(18);
    const proficient = Object.entries(c.skills)
      .filter(([, v]) => v.proficient)
      .map(([k]) => k)
      .sort();
    expect(proficient).toEqual(['insight', 'perception', 'stealth', 'survival']);
    expect(c.savingThrows.strength.proficient).toBe(true);
    expect(c.savingThrows.dexterity.proficient).toBe(true);
    expect(c.savingThrows.wisdom.proficient).toBe(false);
    expect(c.currentHitPoints).toBe('44');
    expect(c.class).toBe('Ranger');
    expect(c.level).toBe('5');
    expect(c.subclass).toBe('Gloom Stalker');
    expect(c.featuresAndTraits).toBe('');
    expect(c.spells[0]).toEqual({
      name: "Hunter's Mark",
      level: '1',
      school: '',
      castingTime: '',
      range: '',
      duration: '',
      description: '',
    });
  });

  it('gives expertise skills the proficiency bonus as a bonus', () => {
    const c = completeDraft({ ...rangerDraft, expertise: ['stealth'] });
    expect(c.skills.stealth).toMatchObject({ proficient: true, bonus: 3 });
  });

  it('still completes an old-shape reply with single-class fields and skill maps', () => {
    const old: Record<string, unknown> = {
      ...rangerDraft,
      class: 'Fighter',
      level: '3',
      subclass: 'Champion',
      skills: { athletics: { proficient: true, value: '+5' } },
      savingThrows: { constitution: { proficient: true, value: '+4' } },
    };
    delete old.classes;
    delete old.skillProficiencies;
    delete old.savingThrowProficiencies;
    const c = completeDraft(old);
    expect(c.classes).toEqual([{ name: 'Fighter', subclass: 'Champion', level: 3 }]);
    expect(c.skills.athletics.proficient).toBe(true);
    expect(c.savingThrows.constitution.proficient).toBe(true);
  });

  it('trims skill keys and drops unknown ones', () => {
    const c = completeDraft({ ...rangerDraft, skillProficiencies: ['deception ', 'flying'] });
    expect(c.skills.deception.proficient).toBe(true);
    expect(c.skills).not.toHaveProperty('flying');
    expect(c.skills).not.toHaveProperty('deception ');
  });

  it('keeps both classes of a multiclass draft and clears the single-class fields', () => {
    const c = completeDraft({
      ...rangerDraft,
      classes: [
        { name: 'Cleric', subclass: 'Life', level: 1 },
        { name: 'Sorcerer', subclass: 'Divine Soul', level: 1 },
      ],
    });
    expect(c.classes).toHaveLength(2);
    expect(c.class).toBe('');
    expect(c.level).toBe('');
  });

  it('copies the play style, trimmed', () => {
    const c = completeDraft({ ...rangerDraft, playStyle: '  Shoot from hiding.\n' });
    expect(c.playStyle).toBe('Shoot from hiding.');
  });

  it.each([[undefined], [''], ['   '], [42], [{ role: 'x' }]])(
    'leaves the play style off when the reply has %j',
    (playStyle) => {
      expect(completeDraft({ ...rangerDraft, playStyle })).not.toHaveProperty('playStyle');
    },
  );
});

describe('applyLevelUp', () => {
  const ranger = () => structuredClone(sampleCharacter);

  it('replaces classes and re-syncs single-class fields', () => {
    const { character } = applyLevelUp(ranger(), {
      set: { classes: [{ name: 'Ranger', subclass: 'Hunter', level: 4 }] },
    });
    expect(character.classes).toEqual([{ name: 'Ranger', subclass: 'Hunter', level: 4 }]);
    expect(character.level).toBe('4');
  });

  it('raises current HP by the gain in maximum HP', () => {
    const { character } = applyLevelUp(ranger(), { set: { hitPointMaximum: '36' } });
    expect(character.hitPointMaximum).toBe('36');
    expect(character.currentHitPoints).toBe('36'); // 28 + 8
  });

  it('adds, replaces and removes features by name', () => {
    const { character } = applyLevelUp(ranger(), {
      add: {
        features: [
          { name: 'favored enemy', description: 'Undead.', category: 'class' },
          { name: 'Extra Attack', description: 'Twice.', category: 'class' },
        ],
      },
    });
    expect(character.features.map((f) => f.description)).toEqual(['Undead.', 'Twice.']);

    const { character: removed } = applyLevelUp(character, {
      remove: { features: ['EXTRA ATTACK'] },
    });
    expect(removed.features.map((f) => f.name)).toEqual(['favored enemy']);
  });

  it('adds new spells, skips ones already known, and reports only the new names', () => {
    const start = {
      ...ranger(),
      spells: [
        {
          ...sampleCharacter.cantrips[0],
          name: 'Cure Wounds',
          level: '1',
          school: 'Evocation',
          castingTime: '1 action',
          range: 'Touch',
          duration: 'Instantaneous',
          description: 'Heal.',
        },
      ],
    };
    const { character, addedSpellNames } = applyLevelUp(start, {
      add: {
        spells: [
          { name: 'cure wounds', level: 1 },
          { name: 'Goodberry', level: 1 },
        ],
      },
    });
    expect(character.spells.map((s) => s.name)).toEqual(['Cure Wounds', 'Goodberry']);
    expect(character.spells[0].description).toBe('Heal.');
    expect([...addedSpellNames]).toEqual(['Goodberry']);

    const { character: removed } = applyLevelUp(character, { remove: { spells: ['goodberry'] } });
    expect(removed.spells.map((s) => s.name)).toEqual(['Cure Wounds']);
  });

  it('sets and clears skill proficiency and expertise', () => {
    const { character } = applyLevelUp(ranger(), levelUpChange);
    expect(character.skills.acrobatics.proficient).toBe(true);
    expect(character.skills.stealth).toMatchObject({ proficient: true, bonus: 2 });

    const { character: cleared } = applyLevelUp(character, {
      remove: { skillProficiencies: ['acrobatics'], expertise: ['stealth'] },
    });
    expect(cleared.skills.acrobatics.proficient).toBe(false);
    expect(cleared.skills.stealth.bonus).toBeUndefined();
  });

  it('keeps concentration and spent slots, which the reply can’t change', () => {
    const status = { concentratingOn: { spell: 'Bless', level: 1 }, usedSpellSlots: { '1': 2 } };
    const reply = { set: { concentratingOn: { spell: 'Fly' }, usedSpellSlots: {} } };
    const { character } = applyLevelUp({ ...ranger(), ...status }, reply);
    expect(character).toMatchObject(status);
    expect(character.concentratingOn).toEqual(status.concentratingOn);
  });

  it('leaves every field the change set does not name exactly as it was', () => {
    const before = ranger();
    const { character } = applyLevelUp(before, levelUpChange);
    const touched = new Set([
      'classes',
      'hitPointMaximum',
      'currentHitPoints',
      'hitDice',
      'features',
      'skills',
      'class',
      'level',
      'subclass',
      'attacks',
      'cantrips',
      'spells',
      'savingThrows',
    ]);
    for (const key of Object.keys(before) as (keyof typeof before)[]) {
      if (!touched.has(key)) expect(character[key], key).toEqual(before[key]);
    }
    expect(character.attacks).toEqual(before.attacks);
    expect(character.savingThrows).toEqual(before.savingThrows);
    expect(character.skills.stealth.value).toBe(before.skills.stealth.value);
  });

  it('replaces the play style, preferring the top-level value over the one in set', () => {
    const start = { ...ranger(), playStyle: 'Old advice.' };
    const playStyleAfter = (change: Record<string, unknown>) =>
      applyLevelUp(start, change).character.playStyle;

    expect(playStyleAfter({ playStyle: ' New advice. ' })).toBe('New advice.');
    expect(playStyleAfter({ set: { playStyle: 'From set.' } })).toBe('From set.');
    expect(playStyleAfter({ playStyle: 'Top.', set: { playStyle: 'From set.' } })).toBe('Top.');
  });

  it.each([[undefined], [''], ['  '], [42], [{ role: 'x' }]])(
    'keeps the play style when the change set has %j',
    (playStyle) => {
      const start = { ...ranger(), playStyle: 'Old advice.' };
      expect(applyLevelUp(start, { playStyle }).character.playStyle).toBe('Old advice.');
      expect(applyLevelUp(start, { set: { playStyle } }).character.playStyle).toBe('Old advice.');
      expect(applyLevelUp(ranger(), { playStyle }).character).not.toHaveProperty('playStyle');
    },
  );

  it('gives a play style to a character that had none', () => {
    const { character } = applyLevelUp(ranger(), levelUpChange);
    expect(character.playStyle).toBe(levelUpChange.playStyle);
  });

  it('does not mutate the existing character', () => {
    const before = ranger();
    const copy = structuredClone(before);
    applyLevelUp(before, levelUpChange);
    expect(before).toEqual(copy);
  });

  it('keeps the status, which the AI cannot set', () => {
    const status = {
      currentHitPoints: '0',
      deathSaves: { successes: 1, failures: 2 },
      conditions: ['prone'],
      exhaustion: 2,
      inspiration: true as const,
    };
    const set = { deathSaves: 'x', conditions: 'x', exhaustion: 0, inspiration: '' };
    const { character } = applyLevelUp({ ...ranger(), ...status }, { set });
    expect(character).toMatchObject(status);
  });

  it('clears death saves when the level raises hit points above 0', () => {
    const dying = {
      ...ranger(),
      currentHitPoints: '0',
      deathSaves: { successes: 1, failures: 2 },
      conditions: ['prone'],
    };
    const { character } = applyLevelUp(dying, { set: { hitPointMaximum: '36' } });
    expect(character.currentHitPoints).toBe('8');
    expect(character).not.toHaveProperty('deathSaves');
    expect(character.conditions).toEqual(['prone']);
  });

  it('ignores fields a change set may not set', () => {
    const { character } = applyLevelUp(ranger(), { set: { skills: {}, nonsense: 'x' } });
    expect(character.skills).toEqual(sampleCharacter.skills);
    expect(character).not.toHaveProperty('nonsense');
  });
});
