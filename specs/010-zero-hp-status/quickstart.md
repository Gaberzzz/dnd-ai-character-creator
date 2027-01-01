# Quickstart: Validate Dropping to 0 HP and Status

Expected behavior is in [contracts/play-rules.md](./contracts/play-rules.md) and [contracts/sheet-ui.md](./contracts/sheet-ui.md). No OpenRouter key is needed.

## 1. Automated checks

```bash
pnpm install
```

```bash
pnpm check
```

The browser tests need Chromium. Install it once with `pnpm exec playwright install chromium`, or set `PLAYWRIGHT_CHROMIUM_PATH`.

| Test file | Checks |
|---|---|
| `tests/lifeState.test.ts` | Every transition, and death saves of 1 to 20 |
| `tests/playChanges.test.ts` | The damage table; healing, hit dice and rests at 0 HP; today's numbers unchanged |
| `tests/undo.test.ts` | Every covered change undone exactly, the limit of 10, joining, edits |
| `tests/conditions.test.ts` | 14 conditions with reminders, exhaustion at every level |
| `tests/characterStore.test.ts` | New fields come back as written, and damaged ones are dropped |
| `tests/characterDraft.test.ts` | A level-up keeps them, and clears death saves when HP rises above 0 |
| `tests/diceRoller.test.ts` | The death save roll in each mode |
| `tests/pdfFieldMapping.test.ts` | Both PDFs the same with and without the new fields |
| `tests/e2e/status.spec.ts` | The steps below, on phone and desktop |
| `tests/e2e/layout.spec.ts`, `touch.spec.ts` | No overflow or small targets, also while dying with conditions; the saves at 375×667 |

## 2. Play it

Run `pnpm dev` and import a level 5 Paladin with 28 of 28 HP and 5 temporary HP. Use a 375×667 window.

1. Apply 50 damage. **Expected**: 0 HP and "Unconscious, dying". 17 was left over, which is under 28.
2. Tap Undo. **Expected**: 28 HP and 5 temporary HP.
3. Apply 61 damage. **Expected**: dead outright, with the reason. Undo.
4. Apply 33 damage, then roll death saves. **Expected**: marks that match the dice, one tap each, and the outcome in the pop-up.
5. Choose Advantage and roll one more. **Expected**: the higher die decides.
6. Undo until no failures are marked. Turn on Crit in the HP panel and apply 3 damage. **Expected**: two failures, and the switch is off again.
7. Reload. **Expected**: the same marks, and no Undo.
8. Heal 1. **Expected**: 1 HP, and row 1 is gone.
9. Turn on Poisoned and Prone, set exhaustion to 3, and turn on Inspiration. Go through all sections. **Expected**: all stay in view.
10. Take a long rest. **Expected**: exhaustion 2, and the rest still on. Undo it. **Expected**: everything as before the rest.
11. Cast a Divine Smite, then Undo. **Expected**: the slot is back, and the roll is still in the history.
12. Damage 5, edit the character's name, save, then Undo. **Expected**: HP is back and the new name stays.
13. Damage 5, edit maximum HP, save. **Expected**: no Undo.
14. Export to JSON, import it. **Expected**: the same conditions, exhaustion and Inspiration.

## 3. Keyboard, screen reader and desktop

1. At 1440 pixels, repeat steps 1, 2 and 9 with the keyboard only. **Expected**: everything can be reached, and Escape closes the panels.
2. With a screen reader, repeat steps 1, 4 and 9. **Expected**: each change is read once.
3. Turn on a grayscale filter. **Expected**: dying, stable and dead, and switches that are on, can still be told apart.

## 4. Older characters and other players

1. Import a file exported before this feature. **Expected**: it opens as before, and exporting it gives the same data.
2. Import one with 0 current HP. **Expected**: dying, with no marks.
3. With a second browser open, roll a death save. **Expected**: both show the same total and breakdown.
