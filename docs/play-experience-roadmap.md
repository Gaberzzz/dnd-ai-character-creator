# Play experience roadmap: D&D AI Character Creator

How to turn the character sheet into something a player can run a whole session from. It comes
from a UI/UX review on 2026-12-31, done as a D&D player: a level 5 Dragonborn Paladin, played on a
1440-pixel-wide desktop and a 375-pixel-wide phone. AI generation and level-up weren't tried,
because they need an API key.

Hosting and releases are in [production-plan.md](production-plan.md).

## How to use this roadmap

Each phase below is one Spec Kit feature, on its own branch:

```text
/speckit-specify phase 1 from docs/play-experience-roadmap.md
```

Then `/speckit-clarify` (it settles the phase's **Open questions**), `/speckit-plan`,
`/speckit-tasks`, `/speckit-implement`, and a PR. Mark the phase's **Status** when it merges.

When specifying a phase, read the **Rules for every phase** too. **Code pointers** are for
`/speckit-plan` and don't belong in the spec. They were right on 2026-12-31, so check them first.

| Phase | Feature                           | Depends on                | Size   | Status      |
| ----- | --------------------------------- | ------------------------- | ------ | ----------- |
| 1     | Correct roll numbers              | none                      | Medium | In review   |
| 2     | Advantage, crits and easy rolling | 1                         | Medium | Not started |
| 3     | Dropping to 0 HP and status       | 2                         | Medium | Not started |
| 4     | Casting spells                    | 1, 2, 3                   | Large  | Not started |
| 5     | Rests and limited-use features    | none                      | Medium | Not started |
| 6     | Inventory for play                | none                      | Medium | Not started |
| 7     | Multiple characters               | none                      | Medium | Not started |
| 8     | Private party rolls               | Production plan, step 3\* | Medium | Not started |
| 9     | A friendlier start                | none                      | Small  | Not started |

\* Production plan step 3 moves shared rolls to lasting storage and asks whether to add rooms. If
rooms are built there, phase 8 covers only what's left.

Phase 1 comes first because wrong numbers undermine every roll. Phases 2–4 help most at the table.
Phases 5–9 can be done in any order.

## Rules for every phase

- **Play changes work outside Edit mode.** Anything a player changes during a session is one or two
  taps away, is saved at once, and isn't undone by cancelling an edit.
- **Old characters still open.** Saved characters and JSON files without the new fields load with
  sensible defaults. New fields survive a reload and a JSON export and import.
- **Phone and desktop both work.** Nothing overflows at 360 pixels wide, and touch targets are at
  least 44×44 pixels.
- **Never guess a number.** If the app can't read a formula or bonus, it says so instead of
  rolling something else.
- **The player has the last word.** The app suggests and tracks, but a DM's ruling can always be
  entered by hand.
- **Don't rely on color alone.** Screen readers announce roll results and state changes.
- **Keep what works:** the pinned HP/AC/initiative strip, the phone's bottom bar, the roll pop-up,
  the Play Style advice and the dark orange-and-gray look.
- **PDF output stays the same** unless the phase says otherwise.

**Rules edition.** The app mixes editions today: the PDF defaults to 2024 and a long rest restores
every hit die (2024), but Divine Smite works the 2014 way. Until a phase decides otherwise, keep
today's behavior. Phases where the editions differ list it as an open question.

---

## Phase 1: Correct roll numbers

**Spec it:** `/speckit-specify phase 1 from docs/play-experience-roadmap.md`
**Depends on:** nothing.

**Goal.** Every number the sheet shows or rolls matches the character.

**Why.** Seen in the review:

- A Paladin with Alert had +5 initiative saved, but the sheet showed and rolled +0. Typing +9 in
  Edit and saving still showed +0.
- `1d8 + 4 slashing + 2d6 fire` can't total less than 7, but it rolled 2. A formula the app can't
  read silently becomes a d20.
- Breath Weapon showed "DC 13 DEX to hit" and rolled d20+13. The AI is told to write save-based
  attacks this way, so generated characters have them too.
- Divine Smite didn't use a spell slot, and was offered on Breath Weapon.

Found in the code, not tried: bonus damage looks only at the first class but uses the total level.
A Rogue 1 / Fighter 4 would get 3d6 Sneak Attack instead of 1d6, and a Fighter 1 / Rogue 4 none.

**In scope:**

- Initiative shows and rolls Dexterity plus any bonus. An edit to it is kept, and a later change to
  Dexterity keeps the bonus.
- Damage formulas can have several dice groups, flat modifiers and damage types. The result shows
  each part and the total.
- An unreadable formula makes no roll and tells the player what to fix.
- Attacks with a save show the ability and DC (for example "DEX save, DC 13") and offer only a
  damage roll.
- Divine Smite and Eldritch Smite spend a slot of the chosen level, and offer only levels with a
  slot left.
- Bonus damage is offered only on attacks it can apply to, and never on save-based ones.
- Bonus damage uses the level of the class that grants it, whichever class is listed first.

**Out of scope:** advantage and crits (phase 2), casting spells (phase 4).

**Done when:**

- A character with Dexterity 10 and a +5 bonus shows and rolls +5, also after a reload.
- `1d8 + 4 slashing + 2d6 fire` always totals 7–24 and shows both dice groups.
- Damage of `special` produces a message and no roll.
- Breath Weapon with "DC 13 DEX" has no to-hit roll.
- A 2nd-level smite uses one 2nd-level slot. With none left, that level can't be chosen.
- A Rogue 1 / Fighter 4 gets 1d6 Sneak Attack, in either class order.

**Open questions:**

- Attacks are free text, so how does the app know a bow is ranged? Suggested: judge by weapon name,
  and keep the option when unsure. Javelins and daggers also work in melee, so they keep it.
- Should Divine Smite follow the 2014 or the 2024 rules? Suggested: 2014, as today.

**Code pointers:** `calculatedInitiative` and `parseModifier` in `app/hooks/useCharacterSheet.ts`;
`rollInitiative` in `app/routes/character-sheet.tsx`; `parseDamageFormula` in
`app/utils/diceRoller.ts`; `app/utils/bonusDamageFeatures.ts`; `changeSpellSlot` in
`app/utils/playChanges.ts`; `FEATURE_RULES` in `app/utils/characterPrompt.ts`.

---

## Phase 2: Advantage, crits and easy rolling

**Spec it:** `/speckit-specify phase 2 from docs/play-experience-roadmap.md`
**Depends on:** Phase 1 (damage formulas with several dice groups).

**Goal.** A player makes any d20 roll the way the DM calls for it, and spots a crit at once.

**Why.** Advantage comes up nearly every fight, but today the player has to roll twice and compare.
Natural 20s and 1s look like any other roll, and crit damage must be worked out by hand. Only the
small die icon can be tapped. On a phone, the Wisdom save is about two screens down.

**In scope:**

- Normal, advantage or disadvantage for every d20 roll: attacks, saves, skills, ability checks and
  initiative. The result shows both dice and which one counted.
- Natural 20s and 1s stand out in the pop-up and the roll history.
- After a natural 20 on an attack, the player can roll crit damage: twice the dice, with modifiers
  added once. Bonus damage such as Sneak Attack and smites can be doubled too.
- The whole row (name and number) can be tapped to roll, not just the icon.
- All six saving throws sit together at the top of Stats on a phone.
- Shared rolls and the Owlbear extension still show the right total and breakdown.

**Out of scope:** applying advantage automatically from conditions, house rules for crits, 3D dice.

**Done when:**

- An attack with advantage shows two d20s and uses the higher. Disadvantage uses the lower.
- Crit damage for `1d8 + 4` totals 6–20.
- At 375 pixels wide, all six saves are visible in Stats without scrolling.
- Every row that can be rolled works by touch, mouse and keyboard.

**Open questions:**

- Does the advantage setting go back to normal after one roll, or stay until changed? Suggested:
  after one roll, so it isn't left on by mistake.
- Do some features crit on a 19 (Champion Fighter)? Suggested: let the player roll crit damage after
  any attack, and highlight only natural 20s.

**Code pointers:** the `roll…` functions, `RollResult` and `SharedRollResult` in
`app/utils/diceRoller.ts`; `AbilityCardsPanel`, `ActionsTab`, `RollToast` and
`RollHistoryInlinePanel` in `app/components/character-sheet/`; `app/routes/api.rolls.tsx`;
`owlbear-extension/src/useRollBridge.ts`.

---

## Phase 3: Dropping to 0 HP and status

**Spec it:** `/speckit-specify phase 3 from docs/play-experience-roadmap.md`
**Depends on:** Phase 2 (natural 20s and 1s).

**Goal.** The sheet shows the character's state at a glance, including when they're dying, and a
mistake is easy to take back.

**Why.** At 0 HP the sheet shows "0" and nothing else, in the tensest moment of the game. Conditions
and Inspiration have nowhere to go, and a mistyped hit has to be worked out and reversed by hand.

**In scope:**

- At 0 HP the sheet clearly says the character is unconscious and offers death saves.
- Death saves: 10 or more succeeds, a natural 1 counts as two failures, and a natural 20 brings the
  character back with 1 HP. Three successes means stable, three failures means dead.
- Taking damage at 0 HP adds a failure, or two from a crit. If the damage left over after reaching
  0 HP is at least the HP maximum, the character dies outright.
- Any healing ends the dying state and clears the death saves.
- Conditions can be switched on and off, each with a short reminder of what it does. Active ones
  show beside HP. Exhaustion has levels.
- Inspiration can be switched on and off beside HP.
- Undo for recent changes to HP, temporary HP, spell slots, hit dice and rests.

**Out of scope:** changing rolls or speed automatically from conditions, timers for conditions,
concentration (phase 4), undoing edits made in Edit mode.

**Done when:**

- Damage that takes HP to 0 shows the unconscious state on a phone without scrolling.
- Each death save rule above has a test.
- Healing at 0 HP clears the death saves.
- Conditions, Inspiration and death saves survive a reload.
- After entering 50 damage by mistake, one undo restores both HP and temporary HP.

**Open questions:**

- Exhaustion differs between 2014 (six different effects) and 2024 (−2 to d20 tests per level).
  Which reminder should it show?
- How far back does undo go? Suggested: the last 10 changes, until the page is reloaded.
- Does a long rest clear any conditions? Suggested: only one level of exhaustion.

**Code pointers:** `app/utils/playChanges.ts` (each change is a pure function, which suits undo);
`applyPlayChange` in `app/hooks/useCharacterSheet.ts`; `VitalsStrip` (phone and tablet) and
`CombatStatsBar` (desktop) in `app/components/character-sheet/`; `app/types/character.ts`.

---

## Phase 4: Casting spells

**Spec it:** `/speckit-specify phase 4 from docs/play-experience-roadmap.md`
**Depends on:** Phase 1 (damage formulas), Phase 2 (saves with advantage, crits), Phase 3 (0 HP and
the status area).

**Goal.** Casting a spell is one action: choose the slot, spend it, roll, and track concentration.

**Why.** Today the player rolls in one place and counts the slot in another, with no reminder of
which spell they're concentrating on. Slots read "0/4" when none are used, which looks like none are
left, while hit dice show what remains.

**In scope:**

- A Cast action on every spell. Cantrips use no slot.
- For leveled spells, the player picks any slot of the spell's level or higher that they have left,
  including Pact Magic slots. The slot is spent.
- Casting offers the spell's attack, damage or healing roll. Damage and healing grow with the slot
  level when the app knows how. When it doesn't, it shows the "At Higher Levels" text.
- A ritual spell can be cast as a ritual without a slot.
- The concentration spell is shown with the character's status. Casting another one warns that the
  first will end.
- Taking damage while concentrating asks for a Constitution save and shows the DC: 10 or half the
  damage, whichever is higher. Failing it, or dropping to 0 HP, ends concentration.
- Spell slots and sorcery points show how many are **left**, like hit dice.
- Save spells show the ability as well as the DC when it's known.

**Out of scope:** choosing prepared spells, a spell browser, Metamagic, counting material
components, and turning slots into sorcery points.

**Done when:**

- Casting a 1st-level spell with a 2nd-level slot uses one 2nd-level slot.
- With no slot high enough left, the spell can't be cast with a slot, and the sheet says why.
- Damage of 30 while concentrating asks for a DC 15 Constitution save.
- A fresh level 5 Paladin reads as 4 of 4 first-level slots left.
- A reload keeps the concentration spell and the slots spent.

**Open questions:**

- The app fills in spell details from the D&D 5e SRD, so some spells have no data for higher slots.
  Is showing the text enough for those? Suggested: yes.
- Should a player be able to cast without spending a slot, for magic items and features? Suggested:
  yes, as a "no slot" choice.

**Code pointers:** `app/components/character-sheet/SpellsTab.tsx`; `app/components/SpellEntry.tsx`;
`damageText` in `app/utils/spellLookup.server.ts` (keeps only the base slot's damage today);
`calculateSpellSlots` in `app/utils/characterUtils.ts`; `app/utils/spellAttackConfig.ts`.

---

## Phase 5: Rests and limited-use features

**Spec it:** `/speckit-specify phase 5 from docs/play-experience-roadmap.md`
**Depends on:** nothing. If Phase 3 is in, undo covers rests and feature uses too.

**Goal.** The sheet tracks everything that runs out, and a rest gives back the right things.

**Why.** Only spell slots, sorcery points and hit dice are tracked. Lay on Hands, Channel Divinity,
Rage, Ki, Bardic Inspiration and Action Surge are just text. There's no short rest, so a Warlock has
to restore slots by hand.

**In scope:**

- A feature can have a number of uses, or a pool of points such as Lay on Hands, and a rest that
  restores it: short, long or none.
- Uses are spent and restored where the feature is shown. Features used in combat can also be
  reached from Actions.
- A short rest lets the player spend hit dice, then restores Pact Magic slots and short-rest
  features.
- A long rest also restores every tracked feature that comes back on a short or long rest.
- Before a rest, the player sees what it will restore.
- New characters and level-ups arrive with uses filled in. Older characters can have them added by
  hand.

**Out of scope:** recharge on a die roll ("Recharge 5–6"), custom rest lengths, magic item charges
(phase 6).

**Done when:**

- A level 5 Paladin can spend 7 of 25 Lay on Hands points and sees 18 left.
- A short rest restores a Warlock's pact slots, but not a Wizard's slots.
- A long rest restores everything above and still does all it does today.
- Leveling up changes a feature's maximum without leaving the remaining uses above it.
- A character saved before this phase opens with its features unchanged.

**Open questions:**

- Where do the maximums come from: the AI, or a built-in table of common class features? Suggested:
  a built-in table for the official classes, and the AI for the rest.
- Some uses come back only in part (2024 Rage returns one use on a short rest). Is that supported
  from the start?

**Code pointers:** `Feature` in `app/types/character.ts`; `longRest` and `spendHitDie` in
`app/utils/playChanges.ts`; `calculateSorceryPoints` in `app/utils/characterUtils.ts` as an example
of a derived maximum; `FeaturesTab` and `LeftStatsPanel` in `app/components/character-sheet/`;
`app/utils/characterPrompt.ts`; `app/utils/characterDraft.ts`.

---

## Phase 6: Inventory for play

**Spec it:** `/speckit-specify phase 6 from docs/play-experience-roadmap.md`
**Depends on:** nothing.

**Goal.** Loot, shopping and used-up items are recorded in seconds, without Edit mode.

**Why.** Equipment is one block of text, and both it and the coins change only in full Edit mode.
Drinking a potion means editing a paragraph.

**In scope:**

- Coins can be added or spent by amount, in play.
- Equipment is a list of items, each with a name, a quantity and optional notes. Items can be added,
  changed, used up and removed in play.
- Items can be marked as equipped and as attuned. The sheet shows attuned items out of three, and
  warns past three without blocking it.
- Magic items can have charges that the player spends and restores.
- Existing equipment text becomes a list without losing any words. Text that can't be split safely
  stays whole as one item.
- Both PDFs and the JSON export still hold all equipment.

**Out of scope:** changing AC or attacks automatically from equipped items, encumbrance, an item
database, automatic coin conversion.

**Done when:**

- Using one of "2 potions of healing" leaves 1, in at most two taps from Inventory.
- Spending 30 of 120 gp leaves 90. Spending more than the character has is refused with a message.
- "Longsword, shield, rations (10 days), 50 ft rope" becomes four items.
- A Bloodwell Vial still adds its bonus to sorcery points.
- A PDF made before and after the change lists the same equipment.

**Open questions:**

- Should the AI return a list of items for new characters, or should the app split its text?
  Suggested: the AI returns a list, and the app splits only older text.
- Should healing potions offer a healing roll? Suggested: yes, for the standard potions.

**Code pointers:** `equipment` is a string in `app/types/character.ts`, and is read by
`app/utils/pdfFieldMapping.ts`, `getBloodwellVialBonus` in `app/utils/characterUtils.ts`,
`parseCharacter` in `app/utils/characterStore.ts` and the AI prompt. Older files are upgraded in
`app/utils/characterMigration.ts`.

---

## Phase 7: Multiple characters

**Spec it:** `/speckit-specify phase 7 from docs/play-experience-roadmap.md`
**Depends on:** nothing.

**Goal.** A player keeps all their characters on a device and never loses one by accident.

**Why.** The browser keeps one character. Generating or importing another replaces it with no
warning, so a campaign character can be lost by trying out an idea.

**In scope:**

- A list of saved characters with name, class, level and when each was last opened.
- Open, duplicate, export and delete a character. Deleting asks first.
- Generating or importing adds a character and never replaces one.
- Leveling up updates the same character.
- The character saved today moves into the list automatically.
- A clear message when the browser's storage is full or blocked, without losing what's there.
- A reminder that characters live on this device only, with a way to export them all.

**Out of scope:** accounts, syncing between devices, sharing characters, portraits.

**Done when:**

- After updating, the player's current character is in the list, unchanged.
- Generating a second character leaves the first as it was, including damage and spent slots.
- Two tabs open on different characters don't overwrite each other.
- One damaged entry doesn't stop the others from opening.

**Open questions:**

- Does the app open on the list or on the last character? Suggested: the last character, as today.
- Importing a file for a character already in the list: add a copy or replace it? Suggested: ask.

**Code pointers:** `app/utils/characterStore.ts` (one versioned record under one key);
`commitCharacter` and `importFromJSON` in `app/hooks/useCharacterGenerator.ts`; the sheet's own
`importFromJSON` in `app/hooks/useCharacterSheet.ts`; `specs/006-mobile-friendly-ui/` for how saving
was designed.

---

## Phase 8: Private party rolls

**Spec it:** `/speckit-specify phase 8 from docs/play-experience-roadmap.md`
**Depends on:** [Production plan](production-plan.md) step 3, which gives shared rolls lasting
storage. Coordinate with its step 6 (the Owlbear extension).

**Goal.** A table sees its own rolls and nobody else's.

**Why.** Everyone on the same server shares one roll list. Strangers see each other's character
names and rolls, and players can't tell that their rolls are shared.

**In scope:**

- A player creates a party and gets a short code to share. Others join with the code or a link.
- Rolls go only to the player's party. Without a party, rolls stay on the device.
- The sheet shows which party the player is in, and lets them leave it.
- A player can make a roll only they can see.
- The device remembers the party after a reload.
- The Owlbear extension joins a party with the same code.
- Codes are hard to guess, and old parties expire.

**Out of scope:** accounts, chat, a DM view of everyone's sheets, initiative tracking.

**Done when:**

- Two players in one party see each other's rolls within a few seconds.
- A third player in another party, or in none, sees none of them, even by calling the server
  directly without the code.
- A private roll never leaves the device.
- Rolls made before joining aren't sent to the party.

**Open questions:**

- Is the party tied to the character or to the device? Suggested: the character, since a player may
  be in two campaigns.
- How long does an unused party last? Suggested: 30 days.
- Should the DM be able to see rolls marked as private? Suggested: no, not in this phase.

**Code pointers:** `app/utils/rollStore.server.ts` (one list in the server's memory);
`app/routes/api.rolls.tsx`; `app/hooks/useSharedRolls.ts` (asks every 3 seconds); `addRoll` in
`app/hooks/useCharacterSheet.ts` (sends every roll); `owlbear-extension/src/`.

---

## Phase 9: A friendlier start

**Spec it:** `/speckit-specify phase 9 from docs/play-experience-roadmap.md`
**Depends on:** nothing.

**Goal.** A new player gets to a character they like without knowing what a model or an API key is.

**Why.** The first things on the page are a model menu and an API key field. The character
description comes last, as an empty box with a single example.

**In scope:**

- The character description comes first.
- Optional choices for class, level, race and tone. They add to the description, and anything left
  out is up to the AI.
- A few example ideas that fill in the description when tapped.
- The model and API key move under "Advanced". When a key is required and missing, the page says so
  up front and explains how to get one.
- While the character is being made, the page shows that it's working and offers Cancel. The
  description is kept after a cancel or an error.
- Errors appear on the page in plain words with what to do next, instead of in a browser alert.
- Importing a character stays easy to find.

**Out of scope:** a step-by-step manual builder, portraits, changing which models are offered,
changing the AI's rules for characters.

**Done when:**

- With a shared server key, a first-time player can generate a character without opening "Advanced".
- Without a shared key, the page explains what's needed before the player writes a description.
- Choosing "Wizard, level 3" and nothing else is enough to generate.
- After a failed request, the description and choices are still there.

**Open questions:**

- Should the page offer "Surprise me"? Suggested: yes, as one of the example ideas.
- If the choices and the description disagree, which wins? Suggested: the description.

**Code pointers:** `app/routes/character-generator.tsx`; `PromptInput`, `ModelSelect` and
`ApiKeyInput` in `app/components/`; `generateCharacterData` and `stopRequest` in
`app/hooks/useCharacterGenerator.ts`; `hasServerApiKey` in `app/utils/serverKey.server.ts`.
