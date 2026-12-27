# Research: Mobile-Friendly UI

Based on reading the current code and on the phone, tablet and desktop measurements recorded in the spec.

## R1. Adapting to screen width

**Decision**: render one component tree at every width and show or hide regions with Tailwind breakpoints. Phone is below `sm` (640px), tablet is `sm` to `xl`, desktop is `xl` (1,280px) and up. These match the spec's definitions exactly.

**Rationale**: the server renders the page without knowing the screen width, so choosing components by width would cause a mismatch or a flash. Keeping one tree also means rotating the phone keeps the section, typed text and unsaved edits.

**Alternatives considered**:

- *Separate phone components chosen with `matchMedia`*: loses state on rotation and doubles the code to maintain.
- *Only making the current grid collapse*: gives one very long page without the bottom bar the owner chose.

**Consequence**: a phone held sideways is usually 640px or wider, so it gets the tablet layout. The vitals strip, HP panel and roll toast therefore appear on everything below desktop, not only on phones. When the browser's text size is raised to 200%, the breakpoints move with it, so the simpler layout appears.

## R2. Sections and navigation

**Decision**: one `section` value drives the phone: `stats`, `actions`, `spells`, `rolls`, `inventory`, `features`, `background`. The bottom bar shows the first four and More, which opens a list of the last three. The existing `activeTab` stays for tablet and desktop. Choosing a section that is also a tab sets both, so a rotation shows the same content. Changing section scrolls to the top.

**Tablet**: ability cards in a left column, tabs on the right, roll history below. The tab strip wraps if it doesn't fit.

**Alternatives considered**: putting the section in the URL, so the phone's back button changes section. This is useful, but it entangles with the generator/sheet switch, which isn't in the URL either. Left for later.

## R3. Hit points and the on-screen keyboard

**Decision**: a strip pinned to the top shows current/max HP, temporary HP, AC and initiative. Tapping HP opens a panel **directly below the strip** with the amount field, Heal, Damage and temporary HP. In edit mode the strip becomes Save and Cancel.

**Rationale**: a panel rising from the bottom is the common pattern, but the keyboard would cover it, and the amount has to be typed. SC-005 holds: tap HP, tap the field (focused automatically where the browser allows), tap Damage.

**Alternatives considered**: a bottom sheet, for the reason above; a custom number pad, which is more to build and less accessible.

## R4. Showing roll results

**Decision**: a toast just under the vitals strip shows the newest local roll. It closes on tap or after 6 seconds, and a new roll replaces it. It is announced politely to screen readers. Only rolls made on this device trigger it; shared rolls go to the history as today.

**Rationale**: at the top it stays visible while the keyboard is open for a custom roll, and it doesn't cover the bottom bar.

## R5. Touch sizes and hover

**Decision**:

- `btnDice` in `theme.ts` loses `opacity-0`. It is dimmed at rest and full strength on hover or focus, at every width. This also fixes the ability-check dice, which never appear on desktop because their row lacks the `group` class.
- Shared button styles get `any-pointer-coarse:min-h-11 any-pointer-coarse:min-w-11` (44px). Tailwind 4.3 has this variant. It covers laptops with touch screens, which report a mouse as their main pointer.
- Spell slot and sorcery point circles can't each be 44px wide in one row on a small phone. On touch devices they become a display only, and the existing − and + buttons do the work at 44px.
- Checkboxes in edit mode get a 44px label area around them.
- Bonus damage conditions, now a hover tooltip, are written out below the buttons. Spell rows already repeat their tooltips in the expanded view.

## R6. Storing the character

**Decision**: `localStorage`, holding one versioned record, written synchronously whenever the committed character changes. The read runs in an effect after the first render. Restore, and both imports, go through one `parseCharacter` function that converts old formats, requires a name and fills in missing lists, so a damaged record can't crash the sheet.

**Rationale**: a character is tens of kilobytes at most, far below the limit of about 5 MB. A synchronous write survives the phone closing the page straight after a tap; a delayed one might not.

**Alternatives considered**:

- *`sessionStorage`*: lost when the tab is closed.
- *IndexedDB*: asynchronous, and more code than one record needs.
- *Saving only when the page is hidden*: phones don't reliably fire those events before closing a page.

**Two tabs**: a tab writes only when its character changes, never just because it opened. The most recently changed character is therefore the one kept.

## R7. Unsaved edits and changes made in play

**Decision**: pressing Edit takes a snapshot. While editing, the snapshot is what gets stored. Save commits the edited version; Cancel returns to the snapshot. Changes made in play (damage, healing, long rest, hit dice, spell slots, sorcery points) apply to **both** the edited version and the snapshot, because some of their controls stay available in edit mode.

**Rationale**: this is the only simple rule that satisfies the acceptance scenario "returns as it was before those edits, with changes made in play kept". Text typed into the HP boxes in edit mode is an edit, not a change made in play.

## R8. Keyboards and zoom

**Decision**: iPhones zoom in on any field with text smaller than 16px, so on touch devices all inputs, selects and text areas are 16px. This is a plain CSS rule in `app.css`, outside Tailwind's layers so that it wins over `text-xs` and `text-sm`. Whole-number fields get `inputMode="numeric"`.

**Exception**: bonus/penalty fields accept negative numbers, and the iPhone number pad has no minus key. They keep their current keyboard.

**Rejected**: turning zoom off in the viewport tag, which stops people with low vision from zooming.

## R9. Testing layout

**Decision**: add `@playwright/test` and a `pnpm test:e2e` command. It runs in `pnpm check` and in the existing `ci` job, so a layout break blocks a merge (owner's decision, 2026-12-27).

**Rationale**: SC-001 to SC-003 are measurements of a rendered page, and Vitest runs without a browser here. Checking 5 widths by 7 sections by 2 modes by hand would not be repeated. The cost is a slower merge check, which now downloads a browser on each run.

**Note**: where a matching browser isn't downloaded, `playwright.config.ts` accepts a browser path from an environment variable.

## R10. Menus, confirmations and files

**Decision**:

- Long rest and clearing the history use the browser's own confirm dialog. The app already uses `alert`, and the dialog works with touch, keyboards and screen readers.
- On phones, `SheetMenu` holds edit, Level Up, PDF edition, PDF export, JSON export, JSON import and back. Long rest is a play action, so it stays out of the menu, with a text label.
- Export waits before releasing the file, instead of doing so immediately.
- The file picker accepts the JSON file type as well as the `.json` extension, since some phone pickers grey out files matched by extension only.
