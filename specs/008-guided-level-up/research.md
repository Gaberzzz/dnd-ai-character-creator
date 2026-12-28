# Research: Guided Level-Up Decisions

Rules were checked on 2026-12-28 against the 2014 SRD API (dnd5eapi.co), D&D Beyond's 2024 free rules, and a community copy of SRD 5.2.1.

## R1. One shared rules module

**Decision**: `app/utils/levelUpRules.ts` holds the tables and pure functions. The browser calls it for live results and the server calls it for the real ones.

**Rationale**: the numbers in the form and on the final sheet come from the same code. The server must check the choices anyway, since a request can hold anything.

**Alternatives considered**: calculating only on the server (the form couldn't show results without a request); fetching rules from the SRD API (adds a network dependency for small, fixed tables, and has no Artificer).

## R2. ASI and feat levels

**Decision**: levels 4, 8, 12, 16 and 19 for every class, plus Fighter 6 and 14, and Rogue 10. Under 2024, level 19 offers an Epic Boon, another feat, or an ASI.

**Rationale**: 2014 levels were confirmed by the SRD API for Fighter, Wizard and Monk. Its Rogue data is wrong (it lists 11, 13, 17 and 20), so Rogue follows the published class table. The 2024 text for level 19 is "an Epic Boon feat … or another feat of your choice for which you qualify", and ASI is itself a feat in 2024. The 2024 Fighter and Rogue levels were read from a summary, not the original table; they match the published rules.

## R3. Multiclass requirements

**Decision**: a score of 13 in the main ability of the new class **and** every current class, using the scores before this level-up.

| Class | Needs 13 in |
|---|---|
| Barbarian | STR |
| Bard, Sorcerer, Warlock | CHA |
| Cleric, Druid | WIS |
| Fighter | STR or DEX |
| Monk, Ranger | DEX and WIS |
| Paladin | STR and CHA |
| Rogue | DEX |
| Wizard, Artificer | INT |

Both editions use the same table. Other classes can't be checked, and the form says so.

## R4. Hit points

**Decision**: the gain is `max(1, die + new CON modifier)`, plus the rise in CON modifier for each earlier level, plus other bonuses. The average is half the die plus 1.

**Rationale**: SRD 5.2.1 gives a minimum of 1 per level, and "your Hit Point maximum increases by 1 for each level you have attained" when the modifier rises.

**Other bonuses**, matched by feature name:

| Feature | Already on the character | Gained in this level-up |
|---|---|---|
| Tough | +2 | +2 × new total level |
| Dwarven Toughness | +1 | not possible |
| Draconic Resilience, when leveling Sorcerer | +1 | +1 × new Sorcerer level |

Draconic Resilience usually arrives with a subclass, after the form. So the bonus is worked out again once the AI has replied, unless the player typed their own number.

## R5. Level 20 increases

**Decision**: the app applies Primal Champion and Body and Mind itself.

**Rationale**: the AI may no longer change ability scores, so a level 20 Barbarian would otherwise lose +4 Strength and Constitution. This gap in the first draft of the spec became FR-027. The 2014 maximum is 24, and the 2024 maximum is 25.

## R6. What the AI may change

**Decision**: the server applies the choices first and sends the AI the updated character. It ignores `classes`, `hitPointMaximum`, `hitDice` and the six ability scores in the reply.

**Rationale**: this enforces FR-019 whatever the model does. A character that already has the new level also makes the AI's task smaller.

**Alternatives considered**: letting the AI apply everything and correcting it afterwards (the features and attacks would be written against wrong numbers).

## R7. Questions and answers

**Decision**: a question gains a `kind`: `subclass`, `feat`, `spells` or `other`. The browser sends the list of answers with each request, in place of the chat history.

- Subclass and feat answers are applied by the app. A feat answer includes its ability score increase, so the final numbers are complete before the review.
- If the AI finishes while a subclass or requested feat is still open, the server returns that question itself, with a text box and no options.
- Answers survive a failed request. Going back to the form clears them, because they may no longer fit.

A subclass is due at level 3 of every class under 2024. Under 2014 it is level 1 for Cleric, Sorcerer and Warlock, 2 for Druid and Wizard, and 3 for the rest. For a homebrew class the AI decides whether to ask.

**Alternatives considered**: a separate "suggest feats" request from the form (an extra AI call and endpoint); keeping the chat history (the server would have to read decisions out of free text).

## R8. Spell levels when multiclassing

**Decision**: the level-up prompt states the highest spell level by **class** level. The new-character prompt stays as it is.

**Rationale**: today's prompt goes by total level. A Fighter 4 who takes one level of Wizard would be offered 3rd-level spells, and this feature makes that case common.

## R9. The review's list of changes

**Decision**: `diffCharacters(before, after)` goes over every field rather than a fixed list. Known fields get friendly names and groups, and any other field still appears under its own name. Lists are compared by entry name.

**Rationale**: a fixed list would miss changes, which FR-024 doesn't allow. The app's internal record of expertise bonuses is left out when the visible total is unchanged. Attack types are filled in only for spells this level-up adds, so untouched spells don't appear as changed.

## R10. Edition on the character

**Decision**: `rulesEdition?: '2024' | '2014'`. It is read as 2024 when missing, and removed on load when invalid. It is written when a level-up is applied.

**Rationale**: old files stay valid and unchanged. The PDF edition control stays separate, because a player may want either sheet.

## R11. Homebrew hit dice

**Decision**: `CharacterClass.hitDie?: number`, used only for classes missing from `CLASS_HIT_DICE`.

**Rationale**: without it, the sheet leaves a homebrew class out of the hit dice it shows and spends. The form asks for the die of every unrecognized class the character has.

## R12. Spell slots

**Decision**: `calculateSpellSlots` first counts the classes that give slots, leaving out Warlock.

| Class | Caster level when it is the only one | When there are several |
|---|---|---|
| Bard, Cleric, Druid, Sorcerer, Wizard | level | level |
| Paladin, Ranger (2024) | half, rounded up | half, rounded up |
| Paladin, Ranger (2014) | half, rounded up, but none at level 1 | half, rounded down |
| Artificer | half, rounded up | half, rounded up |
| Eldritch Knight, Arcane Trickster | a third, rounded up, but none below level 3 | a third, rounded down |

**Rationale**: today every case uses the multiclass rounding, which is wrong for a single class. The SRD API gives a 2014 Ranger 5 four 1st-level and two 2nd-level slots, a Paladin 9 `4/3/2`, and a Paladin 1 none. SRD 5.2.1 says to add "Half your levels (round up) in the Paladin and Ranger classes", and its Ranger 4 / Sorcerer 3 example counts as level 5. The SRD has no Eldritch Knight, Arcane Trickster or Artificer, so those rows follow the published books from memory. Check them against a book when writing the tests.

**Effect on existing characters**: they have no saved edition, so they get the 2024 slots. A 2014 Paladin 1 shows two slots until the edition is set in a level-up.

**Alternatives considered**: a full table per class (more data to get wrong, for the same result).
