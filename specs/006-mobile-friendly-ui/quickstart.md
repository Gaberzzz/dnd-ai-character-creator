# Quickstart: Validate the Mobile-Friendly UI

Expected behavior is in [contracts/sheet-ui.md](./contracts/sheet-ui.md) and [contracts/character-store.md](./contracts/character-store.md).

## Prerequisites

- Node 22 and pnpm 9, then `pnpm install`.
- For the browser tests, once: `pnpm exec playwright install chromium`. In a Claude Code cloud session, skip this and use the preinstalled browser through the path variable in `playwright.config.ts`.
- For step 4, an iPhone with Safari and an Android phone with Chrome.
- An OpenRouter key only for generating a character. Everything else works from an imported file.

## 1. Existing gate

```bash
pnpm check
```

**Expected**: passes, including the new unit tests for the store, changes made in play and sections.

## 2. Browser tests

```bash
pnpm test:e2e --trace off
```

**Expected**: all pass. They cover:

| Test | Checks |
|---|---|
| Layout | Widths 320, 360, 390, 768 and 1,024 × every section × view and edit mode: no sideways scrolling, nothing past the right edge (SC-001). Run with the ranger and with the long-name, 40-spell caster. |
| Touch | Every enabled control's touch area is at least 44 × 44, counting its label (SC-003). Every roll control is visible (SC-002). |
| Play | A skill, save and attack within 3 taps from every section (SC-004). Damage within 3 taps plus typing (SC-005). Toast shown, replaced and dismissed. |
| Restore | 20 changes, each followed by a reload (SC-008). Unsaved edits dropped, play changes kept. Reopen after going back. Damaged and blocked storage. |
| Rotation | Section, typed text and unsaved edits survive a change from 390 × 844 to 844 × 390. |
| Desktop | At 1,440 the four columns are in the same order as before. |

## 3. Desktop by eye

At 1,280 and 1,440 pixels wide, compare the sheet with `master`. **Expected**: the same arrangement. The only visible differences are dimmed dice buttons and the long rest label. Cancel after taking damage keeps the damage.

## 4. Real phones (before merging)

Run `pnpm dev --host` and open the network address on each phone, or use a preview deployment.

| # | Do | Expect |
|---|---|---|
| 1 | Tap the HP amount, a coin field, then a bonus field | No zoom. Number pad for the first two; a minus key for the third. Each field stays visible. |
| 2 | With the keyboard open in Rolls, roll `2d6+3` | The result is visible. |
| 3 | Look at the bottom bar, upright and sideways | Clear of the notch and home indicator. |
| 4 | Apply damage, open several heavy apps, come back | The character returns with the damage. |
| 5 | Export PDF and JSON, then import that JSON | Both files are saved; the import works. |
| 6 | Set the phone's text size to its largest | Nothing overlaps. |

## 5. Player trial (SC-006)

Give 5 players an imported character on their own phones. Without help, ask each to find their armor class, roll an attack and take 7 damage. **Expected**: at least 4 finish all three.
