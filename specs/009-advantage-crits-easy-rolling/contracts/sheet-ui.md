# Contract: Sheet UI

Everything here applies outside Edit mode. Edit mode looks and works as it does today.

## Advantage bar

- Three buttons, left to right: Disadvantage, Normal, Advantage. They form a group named "Next d20 roll", and the chosen one is marked as pressed.
- Pinned under the vitals strip on phones and tablets, and at the top of the page on desktop. Visible in every section.
- The chosen button differs by more than color: it has a check mark.
- Goes back to Normal after one d20 roll.

## Rows that roll

| Row | Accessible name | Rolls |
|---|---|---|
| Ability name, score and modifier | "Roll Strength Check, +4" | Ability check |
| Save | "Roll Wisdom Save, +3, proficient" | Save |
| Skill | "Roll stealth Check, +5, proficient" | Skill check |
| Attack name and bonus | "Roll Longsword Attack, +7 to hit" | To hit |
| Attack damage | "Roll Longsword Damage, 1d8 + 4 slashing" | Damage, or crit damage |
| Initiative | "Roll Initiative, +5" | Initiative |

- Each row is one button with a visible background, a border and the die icon.
- Proficiency shows as a filled or empty mark, not as a checkbox.
- Not rows: the name of a save-based attack or of one whose bonus can't be read, and empty damage.
- At least 44×44 pixels on touch screens.

## Crit switch

- On every attack with a to-hit bonus or a bonus that can't be read, beside its damage. On every spell with an attack roll, beside its roll buttons.
- Named "Longsword crit", with the switch role. Shows "Crit" when off, and "Crit ×2 dice" on a filled background when on.
- While on, bonus damage buttons and smite choices show doubled dice: "Sneak Attack (4d6)", "2nd level (6d8) · 2 left".
- Brutal Critical and Savage Attacks look the same either way.

## Stats on a phone

- "Saving throws" is the first card: two columns, in the order Strength, Dexterity, Constitution, Intelligence, Wisdom, Charisma. It shows STR, DEX and so on, because the full names don't fit. Accessible names are full.
- The ability cards don't repeat the saves on phones. On tablets and desktop nothing moves.
- A character file with a save missing shows the others, as today.

## Results

- A roll with `natural` has a badge in the pop-up and in both history views: a star and "Natural 20", or a warning sign and "Natural 1", in different colors. It never says "success", "hit" or "fail".
- After a to-hit roll that changes a switch, the pop-up adds "Crit on for Longsword" or "Crit off".
- On phones, the pop-up in Stats sits above the bottom bar, so it doesn't cover the saves.
- Results are announced once at every width. On desktop, where there is no pop-up, a hidden status region says the same text.
