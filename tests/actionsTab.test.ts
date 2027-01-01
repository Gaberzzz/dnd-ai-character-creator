import { createElement, type ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import ActionsTab from '~/components/character-sheet/ActionsTab';
import type { CharacterData } from '~/types/character';
import { samplePaladin } from './fixtures/samplePaladin';

const noop = () => {};
const render = (character: CharacterData, props: Partial<ComponentProps<typeof ActionsTab>> = {}) =>
  renderToStaticMarkup(
    createElement(ActionsTab, {
      character,
      isEditing: false,
      openSmitePicker: null,
      setOpenSmitePicker: noop,
      handleCharacterChange: noop,
      handleAttackChange: noop,
      handleAddAttack: noop,
      handleDeleteAttack: noop,
      handleAddCantrip: noop,
      handleDeleteCantrip: noop,
      handleRollAttack: noop,
      handleRollDamage: noop,
      handleRollHealing: noop,
      handleCast: noop,
      lastCast: null,
      handleRollBonusDamage: noop,
      handleRollSmite: noop,
      critSwitches: new Set<string>(),
      onToggleCrit: noop,
      ...props,
    }),
  );

const withAttack = (atkBonus: string, damage = '2d6 fire', name = 'Test'): CharacterData => ({
  ...samplePaladin,
  attacks: [{ name, atkBonus, damage }],
});
const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

describe('attack card', () => {
  it.each([
    ['+7', '+7 to hit', true],
    ['DC 13', 'Save DC 13', false],
    ['special', 'special', false],
    ['', '', false],
  ])('bonus %j', (atkBonus, shown, rolls) => {
    const html = render(withAttack(atkBonus));
    expect(text(html)).toContain(shown);
    expect(html.includes('aria-label="Roll Test Attack, +7 to hit"')).toBe(rolls);
    expect(html.includes('Roll Test Attack')).toBe(rolls);
    expect(html).toContain('aria-label="Roll Test Damage, 2d6 fire"');
    // A row is one button, with the Crit switch beside it.
    expect(html).not.toMatch(/<button(?:(?!<\/button>).)*<button/);
    if (!rolls) expect(text(html)).not.toContain('to hit');
  });

  it('shows a save shortened, and reads it out in full', () => {
    const html = render(withAttack('DC 13 DEX'));
    expect(html).toMatch(/aria-hidden="true"[^>]*>DEX save, DC 13</);
    expect(html).toMatch(/class="sr-only">Dexterity save, DC 13</);
    expect(html).not.toContain('Roll Test Attack');
  });

  it('offers no damage roll when there is no damage', () => {
    expect(render(withAttack('+7', ' '))).not.toContain('Roll Test Damage');
  });

  it('shows the text as typed in edit mode', () => {
    expect(render(withAttack('DC 13 DEX'), { isEditing: true })).toContain('value="DC 13 DEX"');
  });
});

describe('bonus damage', () => {
  it('lists each slot with its dice and how many are left', () => {
    const html = render(
      { ...withAttack('+7', '1d8', 'Longsword'), usedSpellSlots: { '2': 2 } },
      { openSmitePicker: 'Divine Smite-0' },
    );
    expect(text(html)).toContain('1st level (2d8) · 4 left');
    expect(text(html)).toContain('2nd level (3d8) · 0 left');
    const rows = html.match(/<button[^>]*>(?:(?!<\/button>).)* left.*?<\/button>/g)!;
    expect(rows.map((row) => / disabled=""/.test(row))).toEqual([false, true]);
  });

  it('says when no slots are left', () => {
    const html = render({
      ...withAttack('+7', '1d8', 'Longsword'),
      usedSpellSlots: { '1': 4, '2': 2 },
    });
    expect(html).toMatch(/<button[^>]* disabled=""[^>]*>.*?Divine Smite: no slots left/);
  });

  it('is left out, with its explanation, where it can’t apply', () => {
    expect(render(withAttack('+3', '1d8', 'Longbow'))).not.toContain('Divine Smite');
    const both = render({
      ...samplePaladin,
      attacks: [samplePaladin.attacks[0], samplePaladin.attacks[2], samplePaladin.attacks[1]],
    });
    expect(both.match(/expend a spell slot[^<]*<\/li>/g)).toHaveLength(1);
  });
});

describe('Crit switch', () => {
  const switches = (html: string) =>
    [...html.matchAll(/<button[^>]*role="switch"[^>]*>/g)].map(([tag]) => [
      tag.match(/aria-label="([^"]*)"/)![1],
      tag.match(/aria-checked="([^"]*)"/)![1],
    ]);

  it.each([
    ['+7', [['Test crit', 'false']]],
    ['special', [['Test crit', 'false']]],
    ['DC 13 DEX', []],
  ])('bonus %j', (atkBonus, expected) => {
    expect(switches(render(withAttack(atkBonus)))).toEqual(expected);
  });

  it('is on for one of two attacks with the same name', () => {
    const twin = withAttack('+7').attacks[0];
    const html = render(
      { ...samplePaladin, attacks: [twin, twin] },
      { critSwitches: new Set(['attack:1']) },
    );
    expect(switches(html)).toEqual([
      ['Test crit', 'false'],
      ['Test crit', 'true'],
    ]);
  });

  it('is hidden in edit mode', () => {
    expect(switches(render(withAttack('+7'), { isEditing: true }))).toEqual([]);
  });
});

describe('cantrips', () => {
  const cantrip = {
    ...samplePaladin.cantrips[0],
    name: 'Chill of the Grave',
    level: '0',
    school: 'Necromancy',
    castingTime: '1 action',
    range: '120 feet',
    duration: '1 round',
    description: 'A hand.',
    damage: '1d8 necrotic',
    attackType: 'none' as const,
  };

  // The damage button itself is in the opened spell, which tests/e2e/casting.spec.ts checks.
  it('show their damage also when the app doesn’t know the attack', () => {
    expect(text(render({ ...samplePaladin, cantrips: [cantrip] }))).toContain('1d8');
  });
});
