# Quickstart: Validate Advantage, Crits and Easy Rolling

Expected behavior is in [contracts/roll-results.md](./contracts/roll-results.md) and [contracts/sheet-ui.md](./contracts/sheet-ui.md). No OpenRouter key is needed.

## 1. Automated checks

```bash
pnpm install
pnpm check
```

The browser tests need Chromium. Install it once with `pnpm exec playwright install chromium`, or set `PLAYWRIGHT_CHROMIUM_PATH` to a browser you have.

| Test file | Checks |
|---|---|
| `tests/diceRoller.test.ts` | Every row of both result tables; 1,000 rolls per mode and per crit example; today's breakdowns unchanged |
| `tests/critSwitches.test.ts` | Every row of the switch table |
| `tests/bonusDamageFeatures.test.ts` | Doubled labels, normal `dice`, crit-only features unchanged |
| `tests/actionsTab.test.ts` | Rows, names, and where the Crit switch appears |
| `tests/api.rolls.test.ts` | `natural` comes back as sent |
| `tests/e2e/advantage-crits.spec.ts` | The steps below, on phone and desktop |
| `tests/e2e/layout.spec.ts`, `touch.spec.ts` | Still no overflow and no small targets at 320–1440 pixels |

## 2. Play it

Run `pnpm dev` and import a level 5 Paladin with a Longsword (`+7`, `1d8 + 4 slashing`), a Breath Weapon (`DC 13 DEX`, `2d6 lightning`), and all six saves. Use a 375×667 window.

1. Open Stats. **Expected**: six saves fully visible, none behind the bars.
2. Choose Advantage and tap the word "Wisdom". **Expected**: one result with both dice, and the bar back on Normal.
3. Choose Disadvantage, roll Longsword damage, then its attack. **Expected**: the damage is unaffected, and the attack uses the lower die.
4. Attack until a natural 20 comes up. **Expected**: a badge, and only the Longsword's Crit switch on.
5. Tap its damage, then a 2nd-level Divine Smite. **Expected**: 6–20, then 6d8 and one slot spent. The switch stays on.
6. Attack again. **Expected**: the switch goes off, unless it is another natural 20.
7. Look at Breath Weapon. **Expected**: no Crit switch, and its name doesn't roll.
8. Scroll with a finger on the skills. **Expected**: no roll.
9. Press Edit. **Expected**: no bar, no rows that roll, and working checkboxes.

## 3. Desktop, keyboard and screen reader

1. At 1440 pixels, use Tab, Enter and Space only. **Expected**: every row is one stop with a visible focus ring.
2. With a screen reader, roll an attack. **Expected**: the result is read once, including "natural 20" when it is one.
3. Turn on a grayscale filter. **Expected**: natural 20, natural 1, the chosen mode and a Crit switch that is on can all still be told apart.

## 4. Shared rolls

Open the sheet in a second browser, and the Owlbear extension without rebuilding it. Repeat steps 2, 4 and 5 above. **Expected**: all three show the same totals and breakdowns.
