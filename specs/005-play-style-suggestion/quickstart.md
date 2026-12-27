# Quickstart: Validate the Play Style Suggestion

The expected behavior is in [contracts/](./contracts/) and [data-model.md](./data-model.md).

## Prerequisites

- Node 22 and pnpm 9.
- For steps 2–6: an OpenRouter key, either in `OPENROUTER_API_KEY` or typed into the page, and network access to openrouter.ai and www.dnd5eapi.co.

## 1. Automated checks

```bash
pnpm install
```

```bash
pnpm check
```

**Expected**: everything passes. The new tests show that:
- a new character's `playStyle` reaches the browser, with exactly one AI request;
- a missing, empty or non-text `playStyle` doesn't fail generation;
- a level-up replaces the play style, and keeps the old one when none is returned;
- the section renders each state in the [UI contract](./contracts/sheet-ui.md);
- a level-up starts on the free models with the request filled in;
- the Level Up button renders each state in the [level-up contract](./contracts/level-up-ui.md).

## 2. New character

1. Run `pnpm dev` and open the page.
2. Generate `a level 5 wizard who avoids killing`.
3. **Expected**: the sheet opens on the Actions tab with Play Style at the top. It covers combat role, a typical turn and strengths outside combat, and it reflects avoiding killing.

## 3. Quality sample

Generate each prompt 5 times, for 20 characters:

| # | Prompt |
|---|---|
| P1 | `level 5 half-elf ranger who hunts undead` |
| P2 | `level 5 tiefling wizard, evoker, bookish and arrogant` |
| P3 | `cleric 1/divine soul sorcerer 1, human, wandering healer` |
| P4 | `level 3 dwarf fighter, battle master` |

| Check | Target |
|---|---|
| Has a play style | at least 19 of 20 (SC-001) |
| Covers combat role, a typical turn and strengths outside combat | every play style (FR-002) |
| Every ability it names is on the sheet | at least 90% of the play styles (SC-002) |
| 120 words or fewer | at least 90% of the play styles (SC-004) |
| P3 explains using both classes together | every P3 run that has a play style |

## 4. Speed

Compare the `⏱️ model call` log lines from step 3 with 5 runs of each prompt on `master`. The free option can fall back to another model, so compare only runs whose log lines name the same `model`. Run more if a prompt has fewer than 3 matching runs on either side.

**Expected**: one line per character, and a median `ms` no more than 10% higher (SC-005). Free models vary between runs, so compare medians.

## 5. Edit and save

1. Press Edit, change the play style and press Save. **Expected**: the new text shows.
2. Export JSON, reload the page and import the file. **Expected**: the edited text is still there.
3. Press Edit, clear the text and press Save. **Expected**: the section disappears.
4. Import a character file saved before this change. **Expected**: it opens with no Play Style section, and Edit shows an empty box.

## 6. Level-up

1. Generate `level 2 dwarf fighter` with the free models and export it to JSON. Press Back, select the paid model, and import the file. This sets the paid model without spending credit.
2. On the sheet, lower the hit points and edit the play style so it says to avoid killing.
3. Press Level Up. **Expected**: the level-up page opens with "Level up 1 level of Fighter" filled in and "Free models (default)" selected.
4. Press Cancel level up. **Expected**: the sheet reopens with the changes from step 2.
5. Press Level Up again and submit. If a subclass question appears, answer it. **Expected**:
   - The `⏱️ model call` log lines name a free model.
   - The level 3 sheet keeps the changed hit points plus the level's gain, and has a new play style that fits the subclass.
   - The new play style keeps any approach written in step 2, such as avoiding killing.
6. Press Back. **Expected**: the prompt box is empty.
7. Start another level-up with an invalid API key typed in. **Expected**: an error shows, the page stays in level-up mode, and Cancel returns to the unchanged sheet.
8. Start another level-up and import a character file instead. **Expected**: the imported character opens, and Back shows no level-up in progress.
9. Start another level-up, submit it, and press Cancel level up before it finishes. **Expected**: the unchanged sheet opens, no error shows, and it stays unchanged after the reply would have arrived.
10. Import a character saved in the old single-class format and level it up. **Expected**: it works, and the character gains a play style.
11. Edit the class to `Fighter 20` and save. **Expected**: Level Up is disabled and "Maximum level reached" shows.
