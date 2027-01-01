# Quickstart: Validate Correct Roll Numbers

Expected behavior is in [contracts/damage-formula.md](./contracts/damage-formula.md) and [contracts/sheet-ui.md](./contracts/sheet-ui.md). Steps 1 and 2 need no OpenRouter key.

## 1. Automated checks

```bash
pnpm install
pnpm check
```

**Expected**: passes. New tests cover:

| Test file | Checks |
|---|---|
| `tests/damageFormula.test.ts` | Every readable and refused example |
| `tests/diceRoller.test.ts` | 1,000 rolls per example stay in range and add up; today's breakdowns are unchanged |
| `tests/attacks.test.ts` | To-hit, save and plain text; weapon lookup |
| `tests/bonusDamageFeatures.test.ts` | Every multiclass example in both class orders; the attack table; slots left |
| `tests/actionsTab.test.ts` | Labels and buttons on each kind of attack |
| `tests/characterDerive.test.ts` | Every row of the initiative table |
| `tests/pdfFieldMapping.test.ts` | Initiative in both PDFs matches the sheet |
| `tests/api.character.test.ts` | A level-up keeps an edited initiative |
| `tests/e2e/roll-numbers.spec.ts` | The steps below, on phone and desktop |

## 2. Play a Paladin

Run `pnpm dev` and import a level 5 Paladin with Dexterity 10, `"initiative": "+5"`, no `initiativeBonus`, and these attacks:

| Attack | Bonus | Damage |
|---|---|---|
| Longsword | `+7` | `1d8 + 4 slashing (+2 while raging)` |
| Flame Tongue Longsword | `+7` | `1d8 + 4 slashing + 2d6 fire` |
| Longbow | `+3` | `1d8 piercing` |
| Breath Weapon | `DC 13 DEX` | `2d6 lightning` |
| Odd Relic | `special` | `special` |

1. **Initiative** shows and rolls +5. Edit it to +9, save and reload. **Expected**: +9. Raise Dexterity to 14. **Expected**: +11.
2. **Flame Tongue damage**, ten times. **Expected**: 7–24, with slashing and fire labelled.
3. **Longsword damage**. **Expected**: the note is shown as not included.
4. **Breath Weapon**. **Expected**: "DEX save, DC 13", damage only, no smite.
5. **Longbow**. **Expected**: no smite.
6. **Odd Relic damage**. **Expected**: a message and no new roll in the history.
7. **Divine Smite** at 2nd level, twice. **Expected**: Spells shows both 2nd-level slots used, and the 2nd-level choice is disabled. Use the four 1st-level slots too. **Expected**: "no slots left".
8. Repeat 4, 6 and 7 at phone width. **Expected**: nothing overflows, and the message sits above the bottom bar.

## 3. Real generated characters

With an OpenRouter key, generate a Barbarian, a Dragonborn Sorcerer and a Rogue/Fighter at level 5, and level one of them up. Roll every attack once.

**Expected**: no message about unreadable damage. If one appears for text the AI writes often, add that wording to the contract.
