import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  __resetSpellCache,
  enrichSpells,
  spellIndex,
  toCharacterSpell,
  type SrdSpell,
} from '~/utils/spellLookup.server';
import { completeDraft } from '~/utils/characterDraft';
import { deriveStats } from '~/utils/characterDerive';
import { fireBolt, fireball, huntersMark, spellList } from './fixtures/srdSpells';
import { wizardDraft } from './fixtures/drafts';

const BY_INDEX: Record<string, unknown> = {
  'fire-bolt': fireBolt,
  fireball,
  'hunters-mark': huntersMark,
};

/** Answers dnd5e-api URLs from the fixtures; everything else is a 404. */
function stubSrd() {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = String(input);
    if (url.endsWith('/api/2014/spells')) return Response.json(spellList);
    const index = url.split('/api/2014/spells/')[1];
    const body = index && BY_INDEX[index];
    return body ? Response.json(body) : new Response('Not found', { status: 404 });
  });
}

const wizard = () => deriveStats(completeDraft(wizardDraft));

beforeEach(() => __resetSpellCache());
afterEach(() => vi.restoreAllMocks());

describe('spellIndex', () => {
  it('turns a spell name into the API index', () => {
    expect(spellIndex("Tasha's Hideous Laughter")).toBe('tashas-hideous-laughter');
    expect(spellIndex('  Fire Bolt ')).toBe('fire-bolt');
    expect(spellIndex('Hunter’s Mark')).toBe('hunters-mark');
  });
});

describe('toCharacterSpell', () => {
  it('maps a levelled spell with material, damage, save and upcasting', () => {
    const spell = toCharacterSpell(fireball as SrdSpell, { totalLevel: 5, spellSaveDC: '15' });
    expect(spell).toMatchObject({
      name: 'Fireball',
      level: '3',
      school: 'Evocation',
      castingTime: '1 action',
      range: '150 feet',
      duration: 'Instantaneous',
      components: 'V, S, M (A tiny ball of bat guano and sulfur.)',
      damage: '8d6 fire',
      saveDC: 'DEX 15',
      concentration: false,
      ritual: false,
    });
    expect(spell.description).toContain('20-foot-radius sphere');
    expect(spell.higherLevels).toContain('4th level or higher');
  });

  it('scales cantrip damage with character level', () => {
    expect(toCharacterSpell(fireBolt as SrdSpell, { totalLevel: 4 }).damage).toBe('1d10 fire');
    expect(toCharacterSpell(fireBolt as SrdSpell, { totalLevel: 5 }).damage).toBe('2d10 fire');
    expect(toCharacterSpell(fireBolt as SrdSpell, { totalLevel: 17 }).damage).toBe('4d10 fire');
  });

  it('leaves out damage and higher levels when the spell has none', () => {
    const spell = toCharacterSpell(huntersMark as SrdSpell, { totalLevel: 3 });
    expect(spell.damage).toBeUndefined();
    expect(spell.concentration).toBe(true);
    const noHigher = toCharacterSpell(fireBolt as SrdSpell, { totalLevel: 1 });
    expect(noHigher).not.toHaveProperty('higherLevels');
  });
});

describe('enrichSpells', () => {
  it('fills known spells, keeps unknown ones by name, and never asks the AI', async () => {
    const fetchSpy = stubSrd();
    const c = await enrichSpells(wizard());

    expect(c.cantrips[0]).toMatchObject({ name: 'Fire Bolt', damage: '2d10 fire' });
    expect(c.spells[0]).toMatchObject({ name: 'Fireball', saveDC: 'DEX 14' }); // 8 + 3 + INT 3
    expect(c.spells[1]).toEqual({
      name: 'Homebrew Spark',
      level: '1',
      school: '',
      castingTime: '',
      range: '',
      duration: '',
      description: '',
    });
    const urls = fetchSpy.mock.calls.map(([u]) => String(u));
    expect(urls.some((u) => u.includes('openrouter.ai'))).toBe(false);
  });

  it('matches a name that differs only in spacing or punctuation', async () => {
    stubSrd();
    const c = await enrichSpells({
      ...wizard(),
      spells: [{ ...wizard().spells[0], name: 'Fire Ball' }],
    });
    expect(c.spells[0]).toMatchObject({ name: 'Fireball', school: 'Evocation' });
  });

  it('keeps every spell by name when the API cannot be reached', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline'));
    const before = wizard();
    const c = await enrichSpells(before);
    expect(c.cantrips).toEqual(before.cantrips);
    expect(c.spells).toEqual(before.spells);
  });

  it('looks each spell up only once across requests', async () => {
    const fetchSpy = stubSrd();
    await enrichSpells(wizard());
    await enrichSpells(wizard());
    const fireballCalls = fetchSpy.mock.calls.filter(([u]) => String(u).endsWith('/fireball'));
    expect(fireballCalls).toHaveLength(1);
  });

  it('starts every lookup before any of them finishes', async () => {
    const started: string[] = [];
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      started.push(String(input));
      await gate;
      return new Response('Not found', { status: 404 });
    });
    const pending = enrichSpells(wizard());
    await new Promise((r) => setTimeout(r, 0));
    expect(started.filter((u) => /spells\/[a-z-]+$/.test(u))).toHaveLength(3);
    release();
    await pending;
  });

  it('only looks up the names it is given', async () => {
    const fetchSpy = stubSrd();
    const c = await enrichSpells(wizard(), new Set(['Fireball']));
    expect(c.cantrips[0].description).toBe('');
    expect(c.spells[0].description).not.toBe('');
    expect(fetchSpy.mock.calls.some(([u]) => String(u).endsWith('/fire-bolt'))).toBe(false);
  });
});
