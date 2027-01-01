import { createElement, type ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import SpellsTab from '~/components/character-sheet/SpellsTab';
import type { CharacterData } from '~/types/character';
import { toCharacterSpell } from '~/utils/spellLookup.server';
import { samplePaladin } from './fixtures/samplePaladin';
import { recorded } from './fixtures/srdSpells';

const noop = () => {};
const render = (character: CharacterData, props: Partial<ComponentProps<typeof SpellsTab>> = {}) =>
  renderToStaticMarkup(
    createElement(SpellsTab, {
      character,
      isEditing: false,
      handleAddSpell: noop,
      handleDeleteSpell: noop,
      handleCharacterChange: noop,
      handleRollAttack: noop,
      handleRollDamage: noop,
      handleRollHealing: noop,
      handleCast: noop,
      lastCast: null,
      handleSpellSlotChange: noop,
      handleSorceryPointChange: noop,
      critSwitches: new Set<string>(),
      onToggleCrit: noop,
      ...props,
    }),
  );
const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const isOff = (html: string, name: string) =>
  / disabled=""/.test(html.match(new RegExp(`<button[^>]*aria-label="${name}"[^>]*>`))![0]);

const levels = (name: string, level: number): Partial<CharacterData> => ({
  classes: [{ name, subclass: '', level }],
});

describe('what is left', () => {
  it('counts slots that are left, not used', () => {
    const fresh = render(samplePaladin);
    expect(text(fresh)).toContain('1st 4 of 4 left Use Restore 2nd 2 of 2 left');
    expect(text(render({ ...samplePaladin, usedSpellSlots: { '1': 1 } }))).toContain('3 of 4 left');
  });

  it('never goes below 0', () => {
    const html = render({ ...samplePaladin, usedSpellSlots: { '2': 7 } });
    expect(text(html)).toContain('0 of 2 left');
    expect(isOff(html, 'Use a 2nd level slot')).toBe(true);
    expect(isOff(html, 'Restore a 2nd level slot')).toBe(false);
  });

  it('shows the level of pact slots', () => {
    const warlock = { ...samplePaladin, ...levels('Warlock', 5), usedSpellSlots: { warlock: 1 } };
    expect(text(render(warlock))).toContain('Pact 1 of 2 left (3rd level)');
  });

  it('counts sorcery points the same way', () => {
    const sorcerer = { ...samplePaladin, ...levels('Sorcerer', 5), usedSorceryPoints: 2 };
    expect(text(render(sorcerer))).toContain('3 of 5 left');
  });

  it('turns off the button that can do nothing', () => {
    const buttons = (used: number) => {
      const html = render({ ...samplePaladin, usedSpellSlots: { '1': used } });
      return ['Use', 'Restore'].map((way) => isOff(html, `${way} a 1st level slot`));
    };
    expect(buttons(0)).toEqual([false, true]);
    expect(buttons(2)).toEqual([false, false]);
    expect(buttons(4)).toEqual([true, false]);
  });
});

describe('the list', () => {
  const spell = (name: string, level: string) => ({
    ...toCharacterSpell(recorded(name), { totalLevel: 5, spellSaveDC: '9' }),
    level,
  });

  it('puts spells without a readable level last, under their own heading', () => {
    const spells = [spell('Bless', ''), spell('Fireball', '3'), spell('Aid', '2')];
    expect(text(render({ ...samplePaladin, spells }))).toMatch(
      /2nd Level .*Aid.* 3rd Level .*Fireball.* Level unknown .*Bless/,
    );
  });

  it('shows the save with the current DC in the closed row', () => {
    const html = text(render({ ...samplePaladin, spells: [spell('Fireball', '3')] }));
    expect(html).toContain('DEX 14');
    expect(html).not.toContain('DEX 9');
  });
});
