# Research: Casting Spells

Based on the code after phase 3 and on all 319 spells of the SRD service that the app uses, read on 2027-01-01. All 841 unit tests pass before the change.

## R1. Where the bigger dice come from

**Decision**: One reader for the "At Higher Levels" text, used for every spell: new, old or typed by hand. Nothing new is saved with a spell, and the server doesn't change. The reader gives an amount, a step (every level, or every two) and sometimes a damage type. It gives nothing unless the text states exactly one increase of damage or healing.

**Rationale**: The text is already on every saved SRD spell, so a second source would only add a way to disagree. A trial of the reader against the SRD's own table for each slot gave:

| Result | Spells |
|---|---|
| Same as the table at every slot level | 35 of 35 that it read, including Fireball, Cure Wounds and Heal (+10), and Flame Blade and Spiritual Weapon (every two levels) |
| Different from the table | none |
| Not read, so the text and a note are shown | 8: Aid, False Life, Chain Lightning, Flame Strike, Magic Missile, Scorching Ray, Wall of Ice, Wall of Thorns |

Two oddities in the SRD text need care: Moonbeam says "1dl0" with the letter l, and Shatter says "for each level of higher spell slot 2".

**Alternatives considered**: saving the amounts for each slot (doesn't help saved characters); looking spells up again (rejected in the clarifications); a built-in table of spells (large, and doesn't help spells typed by hand).

## R2. Applying the increase

**Decision**: Read the damage with `parseDamage`, add the dice to the matching term, and write it back as text. The steps are the slot level minus the spell's level.

- With a type in the text, the increase goes to that type. Ice Storm's bludgeoning dice grow and its cold dice don't.
- Without one, it is applied only if there is a single dice term. Otherwise the growth counts as unknown.
- Dice of another size are added as their own term. A flat increase is added to a flat amount.

**Rationale**: `rollDamage`, crits and the history keep taking text, so they don't change.

## R3. Cantrips

**Decision**: `cantripDamage(spell, totalLevel)` works the damage out whenever it is shown, rolled or put in a PDF. It reads "increases by 1d10 when you reach 5th level (2d10), 11th level (3d10), and 17th level (4d10)" from the description or the scaling field. It replaces the saved dice only if they are one of those four amounts.

**Rationale**: Saved characters are right at once, without a migration, and the file stays as it was. The text was read correctly for 9 of the 10 SRD cantrips with damage. The tenth, Eldritch Blast, grows by beams and correctly gives nothing. A cantrip outside the SRD, such as Toll the Dead, has no text, so it gets the note from 5th level.

## R4. Which rolls a spell offers

**Decision**: One pure function, `spellRolls(character, spell, level)`, decides the attack, save, damage, healing and notes. Both tabs use it.

| Roll | Known from |
|---|---|
| Attack | the built-in list, or "make a ranged/melee spell attack" in the description |
| Save | the ability in the spell's save field or the built-in list, with the character's current DC |
| Damage | the saved damage, whatever the attack type |
| Healing | the built-in list, or "regains … hit points equal to 1d8 + your spellcasting ability modifier" and "regains 70 hit points" |

**Rationale**: The saved `attackType` is `none` for every spell outside the list, because the app itself wrote it, so `none` means "not known". The healing wording finds 7 of the 10 SRD spells that have a healing amount, and doesn't pick up Vampiric Touch. Of the other three, Mass Heal is worded differently, so it goes in the list. Aid raises the maximum and False Life gives temporary HP, so neither is offered as healing.

**Mistakes found in today's data, fixed here**:

| What | Today | Should be |
|---|---|---|
| Thunderwave's save in the built-in list | Strength | Constitution |
| Regenerate's healing | 4 | 4d8 + 15 |
| Ice Storm, Flame Strike, Meteor Swarm | only the first damage type was saved | both types; corrected when rolled, if the saved text is exactly the partial one |
| Spiritual Weapon, "1d8 + MOD" | can't be rolled | MOD becomes the spellcasting modifier |
| Spellcasting ability written "Charisma" instead of "CHA" | modifier silently 0 | read by its first three letters |

With no spellcasting ability set, the roll has no modifier and a note says so.

**Correction of the partial types in PDFs**: none, because the spec keeps the PDFs as they are.

## R5. The concentration record

**Decision**: One optional field on the character, `concentratingOn: { spell, level?, saves? }`. `saves` lists the damage of each hit that still needs a save, oldest first. The DC is worked out. Details are in [data-model.md](./data-model.md).

**Rationale**: One field can't hold two spells. Ending concentration removes its saves too. Reload, JSON and level-up already carry the whole character.

**0 HP**: `settleLifeState` already runs wherever HP can change outside damage: Save, loading and level-up. It also drops `concentratingOn` when the character isn't up. `applyDamage` does the same, and `castSpell` starts no concentration then.

## R6. Casting as one change

**Decision**: `castSpell(c, spell, how)` spends the slot and sets concentration in one pure step. The hook passes it to `applyPlayChange` with the label "casting Bless".

**Rationale**: One change is one undo entry. `concentratingOn` joins the fields that undo covers, so a hit, a rest, a failed save and ending by hand can all be undone with no extra rules. A cast that changes nothing on the character, such as a cantrip, adds no entry.

**Double taps**: the picker closes with the first tap, and the handler checks that a slot is left.

## R7. Choosing how to cast

**Decision**: A Cast button at the top of an open spell. A cantrip is cast at once. A leveled spell opens a list in place: each kind of slot that is left, "As a ritual", and "No slot". If another spell would end, the same list starts with the warning, and choosing goes ahead.

**Rationale**: Cast, slot, roll is three taps, as SC-001 asks. A separate confirmation would be a fourth. A concentration cantrip opens the list with just "Cast", because the player must be able to back out.

**Alternatives considered**: a browser confirm box (today's rest uses one, but it can't hold the choices); a dialog over the page (more to build, and it hides the spell's text).

## R8. The level that rolls use

**Decision**: The page remembers the last cast: which spell in which list, and its level. A spell's rolls use the first that applies: the last cast, the level of the concentration spell with that name, or the spell's own level. The open spell says which level it is showing. Undo, a rest, an import and editing forget the last cast.

**Rationale**: Moonbeam keeps its dice on later turns, also after a reload, while other spells go back to normal after the next cast.

## R9. Where concentration shows

**Decision**: The first row of `StatusBar`, which today shows only at 0 HP. It shows "Concentrating: Bless" and, when a save is due, a "Save DC 15" button. Tapping the name opens a panel to end concentration, or mark the save as passed or failed.

**Rationale**: Dropping to 0 HP ends concentration, so the two never need the row together. The pinned area is never taller than phase 3 already allows while dying: two rows of 107 pixels at 375×667, with all six saves still in view. The button is where "Death save" is, so it works the same way.

**Conditions**: while one of the five that end concentration is on, the row adds "Stunned ends it" and an "End" button. This is worked out from the character, so there is nothing to dismiss or save. Phase 3's reminders already say that these conditions end concentration.

**Several saves**: the oldest first, with "+1 more" in the accessible name and the panel.

## R10. The concentration save

**Decision**: `rollSavingThrow('Concentration', bonus, mode)` with the Constitution save value, through the same path as other d20 rolls. The result goes in the roll notice: "Kept Bless" or "Lost Bless". If the value isn't a number, no roll is made and the panel opens with the reason.

**Rationale**: As with death saves, advantage, history, sharing and Owlbear need no change. The undo label is "concentration save".

## R11. Showing what is left

**Decision**: "3 of 4 left", with filled markers for available slots. The − and + buttons become "Use" and "Restore". Their accessible names stay, for example "Use a 1st level slot". Saved data still counts used slots.

**Rationale**: Changing the saved meaning would need a migration and could turn old files upside down.

## R12. The spell row component

**Decision**: `SpellEntry` takes the character and the spell, and `ActionsTab` and `SpellsTab` stop repeating about 30 properties each. Its edit mode is removed: nothing uses it since `SpellEditForm`.

**Rationale**: Cast has to work the same in both tabs. A cantrip's level comes from the list it is in. A leveled spell with no readable level gets its own "Level unknown" heading and can only be cast without a slot.
