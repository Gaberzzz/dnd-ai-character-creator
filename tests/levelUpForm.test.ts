import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import LevelUpForm from '~/components/LevelUpForm';
import type { CharacterClass, CharacterData } from '~/types/character';
import type { LevelUpChoices } from '~/utils/levelUpRules';
import { levelUpStart } from '~/utils/levelUpStart';
import { sampleCharacter } from './fixtures/sampleCharacter';

const cls = (name: string, level: number): CharacterClass => ({ name, subclass: 'X', level });

/** The form's text, with one space between elements. */
function render(
  classes: CharacterClass[],
  choices: Partial<LevelUpChoices> = {},
  { showProblems = false, ...extra }: Partial<CharacterData> & { showProblems?: boolean } = {},
) {
  const character = { ...sampleCharacter, hitPointMaximum: '44', classes, ...extra };
  const html = renderToStaticMarkup(
    createElement(LevelUpForm, {
      character,
      choices: { ...levelUpStart(character).choices, ...choices },
      loading: false,
      onChange: vi.fn(),
      onSubmit: vi.fn(),
      showProblems,
    }),
  );
  const text = html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&#x27;/g, "'")
    .replace(/\s+/g, ' ');
  return { html, text };
}

describe('LevelUpForm: class and hit points', () => {
  it('offers every class with its next level, and a new one', () => {
    const { text } = render([cls('Fighter', 4), cls('Rogue', 1)]);
    expect(text).toContain('Fighter 4 → 5');
    expect(text).toContain('Rogue 1 → 2');
    expect(text).toContain('Add a new class');
  });

  it('names the class and score of an unmet requirement', () => {
    const target = { newClass: 'Wizard' };
    const { text } = render([cls('Fighter', 4)], { target }, { intelligence: '10' });
    expect(text).toContain('Wizard needs Intelligence 13');
    expect(text).toContain('My DM allows this');
  });

  it("says when it can't check a class, and asks for its hit die", () => {
    const target = { newClass: 'Blood Hunter', other: true };
    const { text } = render([cls('Fighter', 4)], { target });
    expect(text).toContain("can't check the multiclass requirements of Blood Hunter");
    expect(text).toContain('Hit die of Blood Hunter');
  });

  it('shows the hit points before and after', () => {
    const { text } = render([cls('Fighter', 4)]);
    expect(text).toContain('Average (6)');
    expect(text).toContain('Maximum hit points: 44 → 52');
  });

  it('shows no result for an impossible roll, but keeps the known bonus', () => {
    const features = [{ name: 'Tough', description: '' }];
    const hp = { method: 'roll' as const, roll: 11 };
    const { html, text } = render([cls('Fighter', 4)], { hp }, { features });
    expect(text).not.toContain('Maximum hit points');
    expect(html.split('data-field="hpBonus"')[1]).toMatch(/^[^/]*<span[^]*?value="2"/);
  });

  it('asks for a score it cannot read', () => {
    expect(render([cls('Fighter', 4)], {}, { wisdom: '' }).text).toContain(
      'Wisdom (missing on the sheet)',
    );
  });

  it('shows each problem inside its field, only when asked to', () => {
    const hp = { method: 'roll' as const, roll: 11 };
    const message = 'Enter your roll, from 1 to 10.';
    expect(render([cls('Fighter', 4)], { hp }).text).not.toContain(message);
    const { html } = render([cls('Fighter', 4)], { hp }, { showProblems: true });
    expect(html.split('data-field="hp"')[1].split('</fieldset>')[0]).toContain(message);
  });

  it('tells about the level 20 increases', () => {
    const { text } = render([cls('Barbarian', 19)], {}, { strength: '20', constitution: '18' });
    expect(text).toContain('Barbarian 20 also raises Strength to 24 and Constitution to 22');
  });
});

describe('LevelUpForm: ability scores or feat', () => {
  const heading = 'Ability scores or feat';

  it('shows only at class levels that grant one', () => {
    expect(render([cls('Wizard', 3)]).text).toContain(heading);
    expect(render([cls('Fighter', 5)]).text).toContain(heading);
    expect(render([cls('Fighter', 4)]).text).not.toContain(heading);
    const target = { newClass: 'Rogue' };
    expect(render([cls('Fighter', 3)], { target }).text).not.toContain(heading);
  });

  it('disables a score at its limit', () => {
    const advancement = { kind: 'asi' as const, asi: {} };
    const { html, text } = render([cls('Fighter', 3)], { advancement }, { strength: '20' });
    expect(text).toContain('Strength 20 (at its limit)');
    expect(html.match(/<button[^>]*>Strength/)?.[0]).toContain('disabled=""');
    expect(html.match(/<button[^>]*>Wisdom/)?.[0]).not.toContain('disabled=""');
  });

  it('offers an Epic Boon only at level 19 under 2024', () => {
    expect(render([cls('Fighter', 18)]).text).toContain('Epic Boon');
    expect(render([cls('Fighter', 18)], { edition: '2014' }).text).not.toContain('Epic Boon');
    expect(render([cls('Fighter', 15)]).text).not.toContain('Epic Boon');
  });

  it('accepts a request for suggestions', () => {
    const feat = { name: null, increase: null, epicBoon: false };
    const { html } = render(
      [cls('Fighter', 3)],
      { advancement: { kind: 'feat', feat } },
      { showProblems: true },
    );
    expect(html).not.toContain('role="alert"');
    expect(html).not.toContain('Feat name');
  });
});

describe('LevelUpForm: house rules and edition', () => {
  it('hides house rules until the switch is on', () => {
    const off = render([cls('Fighter', 3)]).text;
    expect(off).toContain('Use DM house rules');
    expect(off).not.toContain('Both ASI and feat');
    expect(off).not.toContain('Bonus feat');

    const on = render([cls('Fighter', 3)], { houseRules: true }).text;
    expect(on).toContain('Both ASI and feat');
    expect(on).toContain('Bonus feat');

    const plain = render([cls('Fighter', 4)], { houseRules: true }).text;
    expect(plain).not.toContain('Both ASI and feat');
    expect(plain).toContain('Bonus feat');
  });

  it.each([
    [undefined, '2024'],
    ['2014', '2014'],
  ] as const)('starts a character with edition %s on %s', (rulesEdition, expected) => {
    const { html } = render([cls('Fighter', 4)], {}, { rulesEdition });
    const checked = html.match(/<input[^>]*name="edition"[^>]*checked=""[^>]*\/><span[^>]*>(\d+)/);
    expect(checked?.[1]).toBe(expected);
  });
});
