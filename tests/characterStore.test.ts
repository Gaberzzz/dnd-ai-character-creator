import { describe, expect, it } from 'vitest';
import {
  parseCharacter,
  readLastCharacter,
  writeLastCharacter,
  writeLastView,
  type GetStorage,
} from '~/utils/characterStore';
import { deriveStats, preserveImpliedBonuses } from '~/utils/characterDerive';
import { sampleCharacter, withoutClasses } from './fixtures/sampleCharacter';

const KEY = 'dnd-creator:last-character';

function fakeStorage(initial: Record<string, string> = {}) {
  const items = new Map(Object.entries(initial));
  const storage = {
    getItem: (k: string) => items.get(k) ?? null,
    setItem: (k: string, v: string) => void items.set(k, v),
  };
  return { items, get: () => storage };
}

const blocked: GetStorage = () => {
  throw new Error('SecurityError');
};
const full: GetStorage = () => ({
  getItem: () => null,
  setItem: () => {
    throw new Error('QuotaExceededError');
  },
});

describe('a Bard with Jack of All Trades saved as a bonus', () => {
  // WIS +2. Jack of All Trades is +1 at level 3 and +2 at level 9.
  const load = (level: number, perception: object, name = 'Bard') => {
    const result = parseCharacter({
      ...sampleCharacter,
      wisdom: '15',
      classes: [{ name, subclass: '', level }],
      skills: { perception },
    });
    if (!result.ok) throw new Error(result.reason);
    return result.character;
  };

  it('loses the bonus on load, so a level-up counts it once', () => {
    const bard = load(3, { proficient: false, value: '+3', bonus: 1 });
    expect(bard.skills.perception).toEqual({ proficient: false, value: '+3' });
    expect(deriveStats(preserveImpliedBonuses(bard)).skills.perception.value).toBe('+3');
  });

  it('loses one saved at a lower level, and gets the right total', () => {
    const bard = load(9, { proficient: false, value: '+3', bonus: 1 });
    expect(bard.skills.perception).toEqual({ proficient: false, value: '+4' });
  });

  it.each([
    ['an item bonus on top', 3, { proficient: false, value: '+4', bonus: 1 }, 'Bard'],
    ['a larger bonus', 3, { proficient: false, value: '+4', bonus: 2 }, 'Bard'],
    ['a penalty', 3, { proficient: false, value: '+1', bonus: -1 }, 'Bard'],
    ['a proficient skill', 3, { proficient: true, value: '+5', bonus: 1 }, 'Bard'],
    ['a Bard 1', 1, { proficient: false, value: '+3', bonus: 1 }, 'Bard'],
    ['another class', 3, { proficient: false, value: '+3', bonus: 1 }, 'Rogue'],
  ])('keeps %s', (_case, level, perception, name) => {
    expect(load(level, perception, name).skills.perception).toEqual(perception);
  });
});

describe('parseCharacter', () => {
  it('returns a complete character unchanged, with fields it does not know', () => {
    const input = { ...sampleCharacter, homebrew: { luck: 3 } };
    expect(parseCharacter(input)).toEqual({ ok: true, character: input });
  });

  it.each([[null], ['text'], [[]], [{}], [{ characterName: '  ' }], [{ characterName: 5 }]])(
    'rejects %j',
    (input) => {
      expect(parseCharacter(input).ok).toBe(false);
    },
  );

  it('converts the old single-class format', () => {
    const result = parseCharacter({ ...withoutClasses(), class: 'Rogue', level: '4' });
    expect(result.ok && result.character.classes).toMatchObject([{ name: 'Rogue', level: 4 }]);
  });

  it('replaces missing or damaged lists', () => {
    const result = parseCharacter({
      characterName: 'Bare',
      attacks: 'none',
      spells: [null, { level: '1' }],
      skills: [],
    });
    expect(result).toEqual({
      ok: true,
      character: {
        characterName: 'Bare',
        equipment: '',
        attacks: [],
        cantrips: [],
        spells: [{ name: '', level: '1' }],
        features: [],
        skills: {},
        savingThrows: {},
        classes: [],
      },
    });
  });

  it('keeps a play style exactly, and in its place', () => {
    const input = { playStyle: ' Hide.\nShoot “é” 🏹 ', ...sampleCharacter };
    const result = parseCharacter(input);
    expect(result).toEqual({ ok: true, character: input });
    expect(Object.keys(result.ok ? result.character : {})).toEqual(Object.keys(input));
  });

  it.each([[''], ['  \n'], [null], [42], [['x']], [{ role: 'x' }], [undefined]])(
    'drops a play style of %j and keeps the rest',
    (playStyle) => {
      const input = { ...sampleCharacter, playStyle };
      const result = parseCharacter(input);
      expect(result).toStrictEqual({ ok: true, character: sampleCharacter });
      expect(input).toHaveProperty('playStyle', playStyle);

      const old = parseCharacter({ ...withoutClasses(), class: 'Rogue', level: '4', playStyle });
      expect(old.ok && old.character).not.toHaveProperty('playStyle');
      expect(old.ok && old.character.classes).toMatchObject([{ name: 'Rogue', level: 4 }]);
    },
  );
});

describe('parseCharacter: rules edition and hit dice', () => {
  it('keeps valid values', () => {
    const input = {
      ...sampleCharacter,
      rulesEdition: '2014',
      classes: [{ name: 'Blood Hunter', subclass: '', level: 3, hitDie: 10 }],
    };
    expect(parseCharacter(input)).toStrictEqual({ ok: true, character: input });
  });

  it.each([['2020'], [2014], [null]])('drops an edition of %j', (rulesEdition) => {
    expect(parseCharacter({ ...sampleCharacter, rulesEdition })).toStrictEqual({
      ok: true,
      character: sampleCharacter,
    });
  });

  it.each([[7], ['10'], [null], [20]])('drops a hit die of %j', (hitDie) => {
    const cls = { name: 'Blood Hunter', subclass: '', level: 3 };
    const result = parseCharacter({ ...sampleCharacter, classes: [{ ...cls, hitDie }] });
    expect(result.ok && result.character.classes).toStrictEqual([cls]);
  });

  it('adds neither to a file without them', () => {
    const result = parseCharacter(sampleCharacter);
    expect(result).toStrictEqual({ ok: true, character: sampleCharacter });
  });
});

describe('the stored character', () => {
  it('comes back as written, with the last view', () => {
    const { items, get } = fakeStorage();
    expect(writeLastCharacter(get, sampleCharacter)).toBe(true);
    expect(JSON.parse(items.get(KEY)!)).toMatchObject({ version: 1 });
    expect(readLastCharacter(get)).toEqual({
      status: 'found',
      character: sampleCharacter,
      view: 'generator',
    });
    expect(writeLastView(get, 'sheet')).toBe(true);
    expect(readLastCharacter(get)).toMatchObject({ view: 'sheet' });
  });

  it('is empty at first', () => {
    expect(readLastCharacter(fakeStorage().get)).toEqual({ status: 'empty' });
  });

  it.each([
    ['not JSON', '{"version":1,'],
    ['another version', JSON.stringify({ version: 2, character: sampleCharacter })],
    ['no name', JSON.stringify({ version: 1, character: {} })],
    ['null', 'null'],
  ])('is unreadable, and kept, when it is %s', (_case, text) => {
    const { items, get } = fakeStorage({ [KEY]: text });
    expect(readLastCharacter(get)).toEqual({ status: 'unreadable' });
    expect(items.get(KEY)).toBe(text);
  });

  it('reports blocked and full storage without throwing', () => {
    expect(readLastCharacter(blocked)).toEqual({ status: 'unavailable' });
    expect(writeLastCharacter(blocked, sampleCharacter)).toBe(false);
    expect(writeLastCharacter(full, sampleCharacter)).toBe(false);
    expect(writeLastView(full, 'sheet')).toBe(false);
  });

  it('opens without its play style when that is damaged', () => {
    const { items, get } = fakeStorage();
    writeLastCharacter(get, sampleCharacter);
    const record = JSON.parse(items.get(KEY)!);
    record.character.playStyle = 42;
    items.set(KEY, JSON.stringify(record));

    const stored = readLastCharacter(get);
    expect(stored.status === 'found' && stored.character).toStrictEqual(sampleCharacter);
  });
});
