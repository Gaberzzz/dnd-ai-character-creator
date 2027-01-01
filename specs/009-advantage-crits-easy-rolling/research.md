# Research: Advantage, Crits and Easy Rolling

Based on the code after phase 1, and on measurements and a mock-up in the running app on 2026-12-31.

## R1. One way to roll a d20

**Decision**: `rollAbilityCheck`, `rollSavingThrow`, `rollSkillCheck` and `rollAttack` share one internal `rollD20(type, name, modifier, mode)`. Each gets an optional last argument, `mode`: `'normal'` (default), `'advantage'` or `'disadvantage'`.

**Rationale**: The four functions are copies of each other today. The default keeps every existing caller and test valid.

**Alternatives considered**: rolling twice and dropping one result in the hook (two places would know the rule, and both rolls could be shared).

## R2. Telling everyone what happened

**Decision**: Put it in the breakdown text, and add one optional field, `natural` (20 or 1).

- Normal rolls keep today's text, unless the die that counted is a 20 or 1.
- Advantage: `15 + 7 = 22 (advantage: 15 over 9)`. Disadvantage: `9 + 7 = 16 (disadvantage: 9 over 15)`. The first number is the one that counted.
- Natural: `20 + 7 = 27 (natural 20)`, or `(natural 20; advantage: 20 over 6)`.

**Rationale**: The pop-up, both histories and Owlbear's message all show the breakdown already, so an extension that hasn't been updated shows everything (FR-024). Phase 1 did the same with bracket notes. `natural` lets the app highlight a roll without reading text. `/api/rolls` stores the roll as sent, so neither it nor the extension changes. Rolls without `natural` look as they do today (FR-025).

**Alternatives considered**: separate `mode` and `dice` fields (nothing would read them; the text already says it); reading "natural 20" out of the text (fragile).

## R3. Crit damage

**Decision**: `rollDamage(name, text, sides?, crit = false)`. After reading the formula, a crit doubles the `count` of every dice term. Flat amounts don't change. The roll is named "Longsword (Crit damage)", and its formula ends in "(crit)".

**Rationale**: Doubling after reading keeps the 100-dice limit on what is written, not on the result, as the spec asks. The name reaches Owlbear unchanged.

**Alternatives considered**: doubling the total (not the rule); rewriting the formula text (`2d6` inside words and brackets is easy to get wrong).

## R4. Where the advantage setting lives

**Decision**: State in `useCharacterSheet`, never saved. The handlers for the five kinds of d20 roll pass it on and set it back to normal. Initiative moves from the route into the hook, so that all of them go through one helper. Custom rolls, damage, healing and hit dice don't touch it.

**Rationale**: One helper means no kind of roll can forget to reset it. React finishes handling one click before the next, so a quick double tap makes the second roll normal.

## R5. Where the advantage control sits

**Decision**: A new `RollModeBar` with three buttons, Disadvantage, Normal and Advantage, in the pinned container under the vitals strip. The container is now shown on desktop too, where it holds only this bar. The bar is hidden in Edit mode, because nothing rolls there.

**Rationale**: It must be visible wherever a d20 roll can be made (FR-005), and initiative can be rolled from every section. One control in one place works at every width and changes with one tap. In the mock-up it was 53 pixels high, and its labels fit at 375, 360 and 320 pixels.

**Alternatives considered**:
- *One button that cycles through the three*: two taps for some changes, and the next state is hidden.
- *Long press or a menu on each roll*: hard to find, and poor for keyboards and screen readers.
- *In the page header*: scrolls out of view.

## R6. Crit switches

**Decision**: State in the hook: the set of attacks whose switch is on, by key. A weapon's key is its position (`attack:0`), so two attacks with the same name stay apart. A spell's key is its name (`spell:Fire Bolt`), because a cantrip can show in both Actions and Spells and should agree with itself.

| Event | Effect |
|---|---|
| To-hit roll, natural 20 | Only that attack's switch is on |
| Any other to-hit roll | All off |
| Player uses the switch | That one changes |
| Damage, bonus damage or smite | No change |
| A weapon is deleted, an edit is cancelled, or a character is imported | All off, because positions may have moved |
| Reload | All off |

**Rationale**: It follows FR-014 exactly. Entering Edit mode and saving keep the switches, as the spec says.

**Alternatives considered**: remembering only one attack (turning on one would silently turn off another); keys by name (fails for two Longswords).

## R7. Bonus damage on a crit

**Decision**: `getBonusDamageFeatures(character, attack, crit = false)` shows doubled dice in its labels, such as "2nd level (6d8)", while `dice` stays the normal amount. The dice are doubled in one place only, `rollDamage`. Features marked `critOnly` are never doubled or relabelled.

**Rationale**: FR-012 asks for the choices to show what will be rolled. Doubling in one place means it can't happen twice.

## R8. Whole rows that roll

**Decision**: A small `RollRow` component: a real `<button>` around the name, number and die icon, with a visible background and border. Ability checks, saves, skills, attacks, attack damage and initiative use it outside Edit mode. Edit mode keeps today's markup.

- The accessible name is today's plus the modifier: "Roll Dexterity Save, +5, proficient".
- Outside Edit mode, the disabled proficiency checkbox becomes a plain mark, because a button can't contain a checkbox.
- The Crit switch sits beside the damage row, not inside it.

**Rationale**: A native button gives one keyboard stop, Enter and Space, a focus ring, and no roll when a finger scrolls. Keeping the start of each name keeps most existing browser tests valid. The two that will need a change are an exact match in `actionsTab.test.ts` and the 0.6 opacity of the die in `play.spec.ts`.

**Alternatives considered**: a click handler on the row's `<div>` (no keyboard or screen reader support without rebuilding both).

## R9. Six saves on a phone

**Decision**: A new `SavingThrowsCard` at the top of Stats, on phones and outside Edit mode only. Two columns, three rows. The save rows inside the ability cards are hidden there, and stay everywhere else.

**Rationale**: Measured at 375×667 with the advantage bar in place and a header of two text lines: the card runs from 287 to 493 pixels, and the bottom bar starts at 610. Even at 320×568 it ends at 493, above the bar at 511. Today the Wisdom save is at 1,355 pixels.

**Known limit**: the pop-up opens over the top of this card for 6 seconds or until tapped, as it does over every section today.

## R10. Highlights and announcements

**Decision**:
- The pop-up and history entries get a badge: a star and "Natural 20", or a warning sign and "Natural 1". The badge is hidden from screen readers, because the breakdown already says it.
- When a to-hit roll changes the switches, the pop-up adds a line: "Crit on for Longsword" or "Crit off".
- Desktop gets a hidden status region with the same text.

**Rationale**: Found while measuring: from 1280 pixels up, the pop-up's whole container is hidden, so screen readers hear nothing when a roll is made. FR-008 and FR-018 need it announced at every width. Sighted desktop players keep using the history beside the sheet, so no pop-up is added for them.

**Alternatives considered**: showing the pop-up on desktop too (repeats the history that is already in view).

## R11. Testing chance

**Decision**: Unit tests replace `Math.random` to force dice, and run 1,000 real rolls for ranges. Browser tests replace it in the page before the sheet loads.

**Rationale**: Every die already comes from `Math.random`, so nothing in the app has to change for tests. A d20 shows `n` when it returns `(n - 0.5) / 20`. Roll ids also use it, but start with the time. Tests that fix it to one value must not make two rolls in the same millisecond.
