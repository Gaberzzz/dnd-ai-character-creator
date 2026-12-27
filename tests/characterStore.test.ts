import { describe, expect, it } from 'vitest';
import {
  parseCharacter,
  readLastCharacter,
  writeLastCharacter,
  writeLastView,
  type GetStorage,
} from '~/utils/characterStore';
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
});
