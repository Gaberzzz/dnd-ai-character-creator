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

describe('status fields', () => {
  const load = (fields: object) => {
    const result = parseCharacter({ ...sampleCharacter, currentHitPoints: '0', ...fields });
    return result.ok ? result.character : null;
  };
  const plain = { ...sampleCharacter, currentHitPoints: '0' };

  it('come back exactly as written', () => {
    const fields = {
      deathSaves: { successes: 1, failures: 2 },
      conditions: ['prone', 'blinded'],
      exhaustion: 6,
      inspiration: true,
    };
    expect(load(fields)).toStrictEqual({ ...plain, ...fields });
    const dead = { deathSaves: { successes: 0, failures: 0, outright: true } };
    expect(load(dead)).toStrictEqual({ ...plain, ...dead });
  });

  it('leave out unknown and repeated conditions', () => {
    expect(load({ conditions: ['prone', 'hasted', 7, 'prone'] })?.conditions).toEqual(['prone']);
    expect(load({ conditions: ['hasted'] })).toStrictEqual(plain);
  });

  it.each([
    { deathSaves: { successes: 7, failures: 0 } },
    { deathSaves: { successes: -1, failures: 0 } },
    { deathSaves: { successes: 1.5, failures: 0 } },
    { deathSaves: { successes: '1', failures: 0 } },
    { deathSaves: { failures: 1 } },
    { deathSaves: { successes: 0, failures: 0 } },
    { deathSaves: { successes: 1, failures: 0, outright: 'yes' } },
    { deathSaves: [1] },
    { conditions: 'prone' },
    { conditions: [] },
    { exhaustion: 0 },
    { exhaustion: 9 },
    { exhaustion: 2.5 },
    { exhaustion: '2' },
    { inspiration: 'yes' },
    { inspiration: false },
    { deathSaves: null, conditions: null, exhaustion: null, inspiration: null },
  ])('are removed when damaged or empty: %j', (fields) => {
    expect(load(fields)).toStrictEqual(plain);
  });

  it('have no death saves above 0 hit points', () => {
    const deathSaves = { successes: 1, failures: 2 };
    expect(load({ currentHitPoints: '4', deathSaves })).not.toHaveProperty('deathSaves');
  });
});

describe('concentration', () => {
  const up = { ...sampleCharacter, currentHitPoints: '5' };
  const load = (concentratingOn: unknown, hp = '5') => {
    const result = parseCharacter({ ...up, currentHitPoints: hp, concentratingOn });
    return result.ok ? result.character : null;
  };

  it.each([
    { spell: 'Bless' },
    { spell: 'Bless', level: 9 },
    { spell: ' Odd  name ', level: 1, saves: [5, 30] },
  ])('comes back exactly as written: %j', (concentratingOn) => {
    expect(load(concentratingOn)).toStrictEqual({ ...up, concentratingOn });
  });

  it.each<[unknown]>([
    [{}],
    [{ level: 1 }],
    [{ spell: '' }],
    [{ spell: '  ' }],
    [{ spell: 5 }],
    ['Bless'],
    [null],
    ...[0, 10, 1.5, '1', null].map((level) => [{ spell: 'Bless', level }] as [unknown]),
    ...[[], [0], [-1], [1.5], ['5'], [5, 0], 5, null].map(
      (saves) => [{ spell: 'Bless', saves }] as [unknown],
    ),
  ])('is removed when damaged: %j', (concentratingOn: unknown) => {
    expect(load(concentratingOn)).toStrictEqual(up);
  });

  it('is removed at 0 hit points', () => {
    expect(load({ spell: 'Bless' }, '0')).not.toHaveProperty('concentratingOn');
  });

  it('adds nothing to a character without it', () => {
    const result = parseCharacter(up);
    expect(result.ok && 'concentratingOn' in result.character).toBe(false);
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
