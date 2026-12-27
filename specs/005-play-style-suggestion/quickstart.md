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
- the section renders each state in the [UI contract](./contracts/sheet-ui.md).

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
| Every ability it names is on the sheet | at least 90% of the play styles (SC-002) |
| 120 words or fewer | at least 90% of the play styles (SC-004) |
| P3 explains using both classes together | every P3 run that has a play style |

## 4. Speed

Compare the `⏱️ model call` log lines from step 3 with 5 runs of each prompt on `master`, using the same model.

**Expected**: one line per character, and a median `ms` no more than 10% higher (SC-005). Free models vary between runs, so compare medians.

## 5. Edit and save

1. Press Edit, change the play style and press Save. **Expected**: the new text shows.
2. Export JSON, reload the page and import the file. **Expected**: the edited text is still there.
3. Press Edit, clear the text and press Save. **Expected**: the section disappears.
4. Import a character file saved before this change. **Expected**: it opens with no Play Style section, and Edit shows an empty box.

## 6. Level-up

The sheet has no Level Up button (see the plan's Open Decision), so send the request directly. With the dev server running and a key set in `OPENROUTER_API_KEY`:

```bash
curl -s http://localhost:5173/api/character \
  --form-string 'prompt=Level up 1 level of Fighter, choosing Champion' \
  --form 'existingCharacter=<character.json'
```

`character.json` is an exported level 2 fighter.

**Expected**: the returned character is level 3 and its `playStyle` is new and fits a Champion. If the reply is a clarification, make the prompt more specific and send it again.
