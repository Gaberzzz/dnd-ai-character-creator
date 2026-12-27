# Contract: Sheet and generator screens

## Regions by width

| Region | Phone (< 640px) | Tablet (640–1,279px) | Desktop (≥ 1,280px) |
|---|---|---|---|
| Name, race, class | top, wraps | top | as today |
| Vitals strip | pinned to top | pinned to top | hidden |
| Combat stats bar | edit mode only | edit mode only | as today |
| Edit / export / import / back | one "Menu" button | row that wraps | as today |
| Long rest | labelled button | labelled button | as today, plus a label |
| Ability cards | Stats section | left column | two columns, as today |
| Tabs | hidden | right column | as today |
| Roll history | Rolls section | below the tabs | right column, as today |
| Bottom bar | fixed | hidden | hidden |
| Roll toast | under the strip | under the strip | hidden (history is on screen) |

Below desktop the page itself scrolls. Fixed-height panels that scroll inside the page are desktop only.

```text
Phone                              Phone, HP panel open
┌──────────────────────────┐       ┌──────────────────────────┐
│ Thalindra Moonwhisper  ☰ │       │ ♥ 21/28 +5   AC 15  +3 ⚄ │
│ Elf · Ranger 3   Long rest│       ├──────────────────────────┤
│ ♥ 21/28 +5   AC 15  +3 ⚄ │ ◄pin  │ Amount [   7 ]           │
├──────────────────────────┤       │ [ Damage ]   [ Heal ]    │
│ DEXTERITY 16      +3   ⚄ │       │ Temp HP [ 5 ]     Close  │
│ Saving throw      +5   ⚄ │       ├──────────────────────────┤
│ Stealth           +5   ⚄ │       │ (section continues)      │
├──────────────────────────┤       ├──────────────────────────┤
│Stats Actions Spells Rolls More│  │Stats Actions Spells Rolls More│
└──────────────────────────┘       └──────────────────────────┘
```

## Bottom bar

- It is a `nav` labelled "Sheet sections" with five buttons, each with an icon and a text label.
- The open section's button has `aria-current="page"`. For Inventory, Features and Background, that is More.
- More opens a list of those three above the bar. Choosing one, tapping outside or pressing Escape closes it.
- It sits above the phone's home indicator, and the page has enough bottom padding that nothing hides behind it.

## Vitals strip

- **View mode:** an HP button (current/max, plus temporary HP when above 0), AC, and initiative with its roll button.
- **HP panel:** opens under the strip. Heal and Damage are disabled until the amount is above 0. Applying one clears the amount and closes the panel.
- **Edit mode:** the strip shows Save and Cancel instead.

## Roll toast

- Shows the roll's name, total and breakdown.
- `role="status"`. It closes on tap or after 6 seconds, and a new roll replaces it and restarts the time.
- It never appears for other players' rolls.
- In the Rolls section on phones it pushes the content down instead of covering it, because the custom roll field and Clear are at the top there.

## Menu (phone)

Edit · Level Up · PDF edition · Export PDF · Export JSON · Import JSON · Back to generator

All are text labels. At level 20, Level Up is disabled and "Maximum level reached" is shown, as on desktop. Tapping outside or pressing Escape closes it.

## Confirmations

| Action | Text |
|---|---|
| Long rest | "Take a long rest? This restores hit points, hit dice, spell slots and sorcery points, and removes temporary HP." |
| Clear roll history | "Clear your rolls from this list?" |

## Spells on a phone

- Each row has the name on the first line, and time, range, hit/DC and effect on the second.
- With spells of two or more levels, a row of level buttons above the list jumps to each level.
- Slots show filled and empty circles with − and + buttons. The circles can't be tapped on touch devices.

## Fields

- Whole numbers open a number keyboard: hit points, temporary HP, armor class, ability scores, coins, class level and the HP amount.
- Bonus and penalty fields keep a keyboard with a minus sign.
- In edit mode, every field has a visible label or an accessible name. Fields that today have only a placeholder gain a label.

## Generator page

- On phones, Generate and Import are full-width, with Generate first.
- The Generate button shows the progress state, as today. On phones it scrolls into view when generation starts, so progress is visible.
- "Reopen {name}" appears above the form when a character is stored.
