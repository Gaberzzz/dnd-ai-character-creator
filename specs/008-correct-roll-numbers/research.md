# Research: Correct Roll Numbers

The formula grammar (R1) and initiative rule (R4) were tried in a throwaway prototype on 2026-12-31. The current behavior was measured with the app's own code.

## R1. Reading damage text

**Decision**: A new `parseDamage(text)` in `app/utils/damageFormula.ts` reads the whole text or refuses it. A formula is terms joined by `+`, `-` or "plus". Each term is dice (`2d6`, `d8`) or a flat number, followed by optional known words, such as a damage type. Brackets are taken out first and kept as notes. Any unknown word makes the whole formula unreadable.

**Rationale**: Known words only is what keeps the app from guessing. `1d8 + STR slashing`, `2d6 per level` and `1d8 slashing or 1d10` all contain readable dice but don't mean just those dice. In the prototype, 13 readable examples were read and all 23 unreadable ones refused.

**Implementation note**: split the text into tokens and walk through them, rather than using one large pattern. It is easier to follow, and can't become slow on long text.

**Alternatives considered**:
- *Pick out the dice and ignore the rest*: gives believable wrong numbers, which is the bug being fixed.
- *Allow any word as a damage type*: accepts "per level" and "STR".
- *A dice library*: adds a dependency, and would still need the word and bracket rules.
- *Structured damage fields*: out of scope in the spec.

## R2. When text can't be read

**Decision**: `rollDamage` and `rollHealing` return `null`, like `rollCustomFormula`. `parseDamageFormula` and its d20 fallback are deleted. The sheet hook turns `null` into a message with the name and text.

**Rationale**: The type makes every caller handle the failure, so a fallback can't return unnoticed.

**Alternatives considered**: throwing an error (easy to miss a caller); disabling the button in advance (the player wouldn't learn why).

## R3. Breakdown text

**Decision**: One dice group keeps today's text: `[5] + 4 = 9`. Several types are labelled: `[5] + 4 slashing + [3 + 6] fire = 18`. Notes and the zero limit are added at the end: `[5] + 3 = 8 (not included: +2 while raging)`.

**Rationale**: The breakdown is the one text already shown in the pop-up, the history, other players' histories and Owlbear. Putting the note there reaches all of them with no change to the server or the extension. The history panel must stop cutting it off.

**Alternatives considered**: a separate `note` field, which Owlbear wouldn't show without a new release.

## R4. Where the initiative bonus lives

**Decision**: Make `initiativeBonus` an optional field of `CharacterData`, and work out the total with `initiativeOf(character)`:

- The *implied* bonus is the saved `initiative` minus the Dexterity modifier, when `initiative` is a number.
- With a saved bonus, use the larger of the saved and implied bonus.
- Without one, use the implied bonus if it is above 0, otherwise 0.

Every change the app makes writes both fields together, so for new saves the two always agree. That includes negative bonuses.

**Rationale**: Nothing is converted on load, so files still come back exactly as exported. The server already sets `initiativeBonus` and it is already saved with generated characters. Only the sheet ignored it.

**Checked in the prototype**:

| Saved character | DEX | `initiative` | Saved bonus | Result |
|---|---|---|---|---|
| Older, with Alert | 10 | +5 | none | +5 |
| Generated, with Alert | 10 | +5 | 5 | +5 |
| Generated, then edited to +9 in the old app | 10 | +9 | 5 | +9 |
| Generated, then DEX raised in the old app | 14 | +5 | 5 | +7 |
| Lowered by the player in the new app | 10 | −1 | −1 | −1 |
| Older, out of date after DEX was raised | 18 | +3 | none | +4 |
| Cleared by the player | 14 | empty | 0 | +2 |

**Level-up**: `preserveImpliedBonuses` already does this for skills and saves. It will set `initiativeBonus` too, before the AI's changes are applied.

**Alternatives considered**:
- *Convert characters when they load*: changes files that should come back as exported.
- *Use the saved `initiative` text alone*: it goes out of date whenever Dexterity changes.

## R5. Reading an attack's bonus

**Decision**: `readAttackBonus(text)` returns one of three kinds. "+7", "7" and "+7 to hit" are to-hit bonuses. Text with a DC, or an ability with a number ("DC 13 DEX", "DEX 13", "13 Dexterity save"), is a save. Anything else is plain text with no roll.

**Rationale**: The AI writes saves as "DC 12 DEX", but players and older characters vary. The stored text doesn't change, so both PDFs print it as today.

## R6. Recognizing weapons

**Decision**: `app/utils/weapons.ts` lists the standard weapons as melee, ranged or both, and whether they are finesse. A name matches when it contains the weapon as whole words, longest first, so "Flame Tongue Longsword" is a longsword and "Hand Crossbow" isn't just a crossbow. Generic words such as "sword", "axe" and "bow" are included. Spells already known to the app, such as *Fire Bolt*, aren't weapons. Everything else is unknown, and keeps its bonus damage.

**Unarmed strikes** count as unknown. Tables rule differently on smiting with a fist, so the player decides.

**Thrown weapons** such as javelins and daggers count as melee. The sheet can't know whether one is being thrown.

**Alternatives considered**: a weapon-type menu on each attack (more accurate, but it is a structured form, which is out of scope).

## R7. Bonus damage per attack

**Decision**: `getBonusDamageFeatures(character, attack)` replaces the version that took a class name and a total level. Each feature names the class whose level it uses and the weapons it needs:

| Feature | Level used | Weapons |
|---|---|---|
| Sneak Attack | Rogue | Finesse or ranged |
| Divine Smite, Improved Divine Smite | Paladin | Melee |
| Colossus Slayer, Dread Ambusher | none | Any |
| Planar Warrior | Ranger | Any |
| Eldritch Smite | none (pact slot level) | Any |
| Brutal Critical | Barbarian | Melee |
| Savage Attacks | none (Half-Orc) | Melee |

Brutal Critical and Savage Attacks use the first die in the attack's damage: d12 for a greataxe and d6 for a greatsword (2d6). With no readable die, tapping them shows the message from R2.

## R8. Smite choices and spending

**Decision**: The choices come from `calculateSpellSlots` and `usedSpellSlots`, replacing the two hand-written level tables. Each carries the slot key that `changeSpellSlot` expects. The handler checks that a slot is left, rolls, then spends it with `applyPlayChange`.

- Divine Smite: ordinary slots, plus pact slots if there are any. Dice are 1 + slot level, at most 5.
- Eldritch Smite: pact slots only. Dice are 1 + slot level.
- With no slots left, the button stays, disabled, and says "no slots left".

**Rationale**: It reuses the change the Spells section makes, so the slot counter, saving and long rest need no work. A level 5 Paladin / Sorcerer also gets the slots they really have.

## R9. Where the message goes

**Decision**: A new `RollProblem`, fixed near the bottom of the screen at every width, and above the phone's bottom bar. It stays until dismissed or until the next successful roll. Its `role="alert"` region is always on the page, so screen readers announce what appears in it.

**Rationale**: The roll pop-up exists only below desktop width, so it can't be used alone. Unlike a result, this message asks the player to do something, so it doesn't close by itself.

**Alternatives considered**: a browser alert (blocks the page mid-turn); a line on the attack card (spells and bonus damage would each need one).

## Two spell fixes

- ***Toll the Dead***: saved characters hold `1d12` as the alternate damage, whatever their level. The alternate will be made from the main damage instead (`2d8` gives `2d12`), which also corrects saved characters.
- ***Prayer of Healing***: the app's table says 1d4. The 2014 rules, which the app follows for spells, say 2d8 plus the casting modifier.
