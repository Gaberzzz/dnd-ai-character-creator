# Contract: Sheet UI

## Attack card (view mode)

| Attack bonus | Shown | Rolls offered |
|---|---|---|
| `+7` | "+7 to hit" | To hit, damage |
| `DC 13 DEX` | "DEX save, DC 13" | Damage |
| `DC 13` | "Save DC 13" | Damage |
| `special` | "special" | Damage |
| empty | nothing | Damage |

- Screen readers get the full ability name: "Dexterity save, DC 13".
- With empty damage, no damage roll is offered.
- Button names stay as they are: "Roll {name} Attack" and "Roll {name} Damage".
- Edit mode still shows the text as it was typed.

## Bonus damage

Shown under each attack it can apply to, by the rules in [research.md R7](../research.md). An attack with none has no extra row. The list of conditions shown on touch screens covers only features offered on at least one attack.

| Attack | Level 11 Paladin | Rogue |
|---|---|---|
| Longsword | Smite, Improved Smite | none |
| Javelin | Smite, Improved Smite | none |
| Dagger | Smite, Improved Smite | Sneak Attack |
| Longbow | none | Sneak Attack |
| Moonbrand (unknown) | Smite, Improved Smite | Sneak Attack |
| Breath Weapon (`DC 13 DEX`) | none | none |
| Fire Bolt | none | none |

## Smite choices

- The button opens a list, as today. Each row shows the slot, the dice and how many are left: "2nd level (3d8) · 2 left". Pact slots say "Pact slot, 3rd level (4d8) · 1 left".
- Rows with 0 left are disabled.
- Choosing a row rolls the damage, spends the slot and closes the list: two taps from the attack.
- With no slots left at any level, the button is disabled and reads "Divine Smite: no slots left".

## Initiative

- The header, the pinned strip, the roll and both PDFs show the same number.
- In Edit mode the field starts with that number. Changing Dexterity updates it.
- Clearing it and saving shows the Dexterity modifier.

## Message for unreadable text

> **Can't roll Breath Weapon.** "special" isn't a damage formula. Use something like 1d8 + 3 fire, and put notes in (brackets).

For Brutal Critical and Savage Attacks with no readable weapon die:

> **Can't roll Brutal Critical.** No weapon die found in "1 piercing".

- At the bottom of the screen in every section and at every width, above the phone's bottom bar.
- Stays until "Dismiss" is pressed or another roll succeeds. A new problem replaces it.
- Announced by screen readers. The Dismiss button is at least 44×44 pixels on touch screens.
- Long text wraps, and the quoted text is cut after 80 characters.
