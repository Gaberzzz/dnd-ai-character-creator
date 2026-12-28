---

description: "Task list for Guided Level-Up Decisions"
---

# Tasks: Guided Level-Up Decisions

**Input**: Design documents from `/specs/008-guided-level-up/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)

**Tests**: Included, because the plan and quickstart step 1 call for them. No test may reach an outside service.

**Organization**: Tasks are grouped by user story. Story 7 (the spell slot fix) comes first because it stands alone. Story 5 comes before Story 3 because suggested feats need its question panel.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on unfinished tasks)
- **[Story]**: US1–US7 from spec.md
- Paths are from the repository root

---

## Phase 1: Setup

- [X] T001 Run `pnpm install`, then `pnpm check` as defined in package.json. Confirm it passes before any change, and note any failure that already exists.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: the edition field that every story reads.

- [X] T002 In app/types/character.ts, add `export type RulesEdition = '2024' | '2014'`, `rulesEdition?: RulesEdition` on `CharacterData` (comment: missing means 2024), and `hitDie?: number` on `CharacterClass` (comment: only for classes the app doesn't know). In app/utils/characterUtils.ts, add `editionOf(character): RulesEdition`, which returns `'2014'` only for `'2014'`.
- [X] T003 [P] Extend tests/characterStore.test.ts: a valid `rulesEdition` and `hitDie` survive `parseCharacter`; `rulesEdition` of `'2020'`, `2014` (a number) or `null` is removed; a `hitDie` other than 4, 6, 8, 10 or 12 is removed from its class; a file with neither comes back without them.
- [X] T004 In `parseCharacter` in app/utils/characterStore.ts, remove invalid values as T003 describes. "Missing means 2024. Any other value is removed on load." Don't add the field to files that lack it. Depends on T002.

**Checkpoint**: Story 7 and the level-up work can start, in parallel.

---

## Phase 3: User Story 7 - Correct spell slots (Priority: P1)

**Goal**: the sheet and both PDFs show the slots the rules give. This phase can be released by itself.

**Independent Test**: every spellcasting class at every level, in both editions, matches the published tables.

- [X] T005 [P] [US7] Create tests/spellSlots.test.ts for `calculateSpellSlots`. Write the expected values out as tables, not as formulas. The new cases must fail before T006:
  - Paladin and Ranger levels 1 to 20: the published half-caster table, with level 1 giving two 1st-level slots under 2024 and none under 2014;
  - Eldritch Knight and Arcane Trickster levels 1 to 20: none at levels 1 and 2, `2` at 3, `3` at 4, `4/2` at 7, `4/3` at 10, `4/3/2` at 13, `4/3/3` at 16, `4/3/3/1` at 19;
  - Artificer levels 1 to 20, and full casters at levels 1, 5 and 20: unchanged from today;
  - Ranger 3 / Wizard 1: caster level 3 under 2024, 2 under 2014. Ranger 4 / Sorcerer 3: caster level 5 in both;
  - Paladin 5 / Fighter 2 (Champion): slots of a Paladin 5, because only one class casts;
  - Ranger 5 / Warlock 2: Ranger slots `4/2`, with two 1st-level pact slots kept separate;
  - Fighter 7 without a casting subclass: none. A missing edition gives the 2024 result.
- [X] T006 [US7] In app/utils/characterUtils.ts, fix `calculateSpellSlots` and `getCasterLevel` following the table in research R12. Count the classes that give slots at their level, leaving out Warlock, and use the single-class column when there is one and the other column when there are several. Read the edition with `editionOf`. Depends on T002 and T005.
- [X] T007 [US7] Run `pnpm test` and `pnpm test:e2e`. Where tests/pdfFieldMapping.test.ts, tests/playChanges.test.ts or a file in tests/e2e/ expects an old slot count, check the new one against the published table before changing it. Add a case to tests/pdfFieldMapping.test.ts: a Ranger 5 prints four 1st-level and two 2nd-level slots in both editions of the PDF. Depends on T006.

**Checkpoint**: slots are right everywhere. This can ship now.

---

## Phase 4: Level-up rules and server (blocks Stories 1 to 6)

**Purpose**: the shared rules, and a server that applies them before the AI. From T015 on, the old browser flow no longer works until Story 1 is done.

- [X] T008 [P] In app/utils/characterUtils.ts, make `getHitDiceByClass` and `getHitDiceGroups` use `CLASS_HIT_DICE[name] ?? cls.hitDie`. Cover it in a new tests/hitDice.test.ts: a Blood Hunter 3 with `hitDie: 10` and a Rogue 1 gives `3d10 + 1d8`; known classes ignore `hitDie`.
- [X] T009 [P] Create tests/levelUpRules.test.ts. Cover:
  - `grantsAdvancement` for all 13 classes × 20 levels against the list in FR-009, and "Fighter 3, add Rogue" granting none;
  - `requirementProblems` for each row of the research R3 table, including "STR or DEX", every current class, and an unknown class reported as not checkable;
  - each of the 10 rules under Validation in data-model.md, once passing and once failing;
  - hit points: Fighter 4 → 5 with CON 14 gains 8 on average and 5 on a roll of 3; Fighter 5 → 6 with CON 15 → 16 gains 14; a Wizard with CON 1 gains at least 1; Tough held (+2) and newly gained (+2 × total level); Dwarven Toughness; Draconic Resilience held, newly gained, and ignored when leveling another class; a typed `hpBonus` replaces them all;
  - maximum and current hit points rise by the same amount, for a wounded character too;
  - Barbarian 20 (up to 24 under 2014, 25 under 2024) and Monk 20 (2024 only);
  - Epic Boon only under 2024 at class level 19, up to 30;
  - `resolveChoices`: feat answers fill open feats in order; a subclass answer is ignored if the class has one; what is still open is reported;
  - `houseRules: false` with a `dmBonus` or `both` is a problem.
- [X] T010 Create app/utils/levelUpRules.ts with the types `LevelUpChoices`, `Advancement`, `Asi`, `FeatChoice`, `Answer` and `QuestionKind` from data-model.md, and the tables from research R2, R3, R5 and R7: advancement levels, multiclass requirements, level 20 increases and subclass levels by edition. Add `grantsAdvancement(className, classLevel)`, `subclassDue(className, classLevel, edition)` and `requirementProblems(character, newClass)`. Match class names trimmed and in lowercase. Depends on T002 and T009.
- [X] T011 In app/utils/levelUpRules.ts, add `validateChoices(character, choices): { field, message }[]` with the 10 rules under Validation in data-model.md. Constraints to keep exactly: `notes` is a "string, up to 2,000 characters"; `hitDice` is one of 4, 6, 8, 10 or 12; "A roll is a whole number from 1 to the hit die"; "An ASI totals 2 points, on one or two abilities, and takes no score above 20"; "A feat's increase takes no score above 20, or 30 for an Epic Boon". It must not throw on malformed input, because the server passes it whatever was posted. Depends on T010.
- [X] T012 In app/utils/levelUpRules.ts, add `resolveChoices(character, choices, answers)`, `applyChoices(character, resolved)` and `automaticHpBonus(before, after)`, following "Applying a level-up" in data-model.md. Don't change the input. Keep each class's `description` and `hitDie`, keep the single-class fields in step (export `syncSingleClassFields` from app/utils/characterDraft.ts), set `hitDice` with `getHitDiceByClass`, and set `rulesEdition`. T009 passes. Depends on T008 and T011.
- [X] T013 In app/utils/characterDraft.ts, change `applyLevelUp`: `set` ignores `classes`, `hitPointMaximum`, `hitDice` and the six ability scores, and no longer raises current hit points. Leave `completeDraft` alone. Update tests/characterDraft.test.ts and the `levelUpChange` fixture in tests/fixtures/drafts.ts: a reply with a wrong level, hit points, hit dice and scores changes none of them, and everything else merges as before. Depends on T012.
- [X] T014 In app/utils/characterPrompt.ts, rewrite `buildLevelUpSystemPrompt(edition)` and `buildLevelUpUserMessage(...)` to say what "What the AI is told" in contracts/api-character.md lists. Give the level-up its own spell rules (research R8), by **class** level: full casters half their level rounded up; Paladin, Ranger and Artificer 2nd-level spells at 5, 3rd at 9, 4th at 13, 5th at 17; Eldritch Knight and Arcane Trickster 1st at 3, 2nd at 7, 3rd at 13, 4th at 19; Warlock like full casters, up to 5th. The new-character prompt must not change. Depends on T010.
- [X] T015 In app/routes/api.character.tsx, change the level-up path to contracts/api-character.md. Depends on T012, T013 and T014:
  - read `choices` and `answers`, and stop reading `messages`; `prompt` is only for new characters;
  - answer 400 before any AI call when `choices` is missing or `validateChoices` finds a problem;
  - call `resolveChoices` and `applyChoices` on `preserveImpliedBonuses(existingCharacter)`, then make one AI call;
  - tidy a clarification: a valid `kind`, or `spells` when the question mentions spells or cantrips, or `other`; `options` as a list of text;
  - if the reply is a level-up but a subclass or feat is open, return that question with `options: []`;
  - otherwise merge, add each chosen feat that has no feature of that name (`category: 'feat'`), work out the hit point bonus again if `hpBonus` is null, then `deriveStats` and `enrichSpells`.
- [X] T016 Update the level-up tests in tests/api.character.test.ts. Cover every row and rule in contracts/api-character.md: both 400s with no AI call; exactly one AI call otherwise; wrong numbers in the reply ignored; the server's own subclass and feat questions; `kind` guessed; a feat answer's increase applied; Draconic Resilience added by the AI raising hit points; the edition in the prompt; no 3rd-level spells offered to Fighter 4 / Wizard 1. Depends on T015.

**Checkpoint**: `pnpm test` passes. The server accepts guided level-ups.

---

## Phase 5: User Story 1 - Choose the class and hit points (Priority: P1) 🎯 MVP

**Goal**: Level Up opens the form, and the app applies the class and hit points chosen.

**Independent Test**: level a Fighter 4 / Rogue 1 as a Rogue on average hit points, with an AI reply holding wrong numbers. The result is Fighter 4 / Rogue 2 with the right hit points and hit dice.

- [X] T017 [P] [US1] Replace tests/levelUpStart.test.ts with tests for the starting choices: the character's edition; the only class selected, or none when there are several; average hit points; `hpBonus` null; house rules off; the default model.
- [X] T018 [P] [US1] Create tests/levelUpForm.test.ts, rendering the component to HTML as tests/levelUpButton.test.ts does. Cover: options read "Fighter 4 → 5" and "Rogue 1 → 2"; the multiclass warning names the class and score; a hit die is asked for an unrecognized class; the result reads "44 → 52"; an unreadable score asks for a value; each problem shows beside its field.
- [X] T019 [US1] Change app/utils/levelUpStart.ts to return `{ choices, modelId }` as T017 describes. Depends on T010 and T017.
- [X] T020 [US1] Move the request and error handling of `generateCharacterData` in app/hooks/useCharacterGenerator.ts into a shared helper there or in app/utils/characterRequest.ts, taking a `FormData` and an `AbortSignal`. New characters must work as before.
- [X] T021 [US1] Create app/hooks/useLevelUp.ts with the states in data-model.md ("States of a level-up"): `form`, `loading`, `question` and `review`. Depends on T019 and T020:
  - it holds the character, choices, answers, question and error. A late reply after Cancel or Back is ignored;
  - a failure returns to the form, or to the question being answered, keeping choices and answers;
  - changing the class or edition drops only the choices that no longer apply;
  - fill in attack types only for spells the level-up added (research R9);
  - until T032, a finished level-up is saved and opens the sheet straight away.
- [X] T022 [US1] Create app/components/LevelUpForm.tsx with these rows of the Form table in contracts/level-up-ui.md: Class, New class, Hit die, Requirement warning, Hit points, Other hit point bonuses, Hit point result, Level 20 increases, Missing values, Notes and Continue. Get every number from app/utils/levelUpRules.ts. Continue with problems shows each beside its field, moves focus to the first and sends nothing. Use the styles in app/utils/theme.ts. Depends on T012 and T018.
- [X] T023 [US1] In app/routes/character-generator.tsx, show the form in level-up mode in place of `PromptInput`, using `useLevelUp`. Take the level-up state out of app/hooks/useCharacterGenerator.ts, and the `isLevelUp` and `hasClarification` props out of app/components/PromptInput.tsx. Cancel reopens the sheet unchanged. Depends on T021 and T022.
- [X] T024 [US1] Create tests/e2e/level-up.spec.ts and move the level-up test there from tests/e2e/generator.spec.ts. With `/api/character` stubbed: complete a level-up without an ASI; check the posted `choices`; a failed request keeps the form; Cancel while loading reopens the unchanged sheet; no overflow at 320px and no small controls, with the helpers in tests/e2e/helpers.ts. Depends on T023.

**Checkpoint**: level-ups work at every level that grants no ASI. Don't release before Story 2, because other levels can't be completed.

---

## Phase 6: User Story 2 - Choose an ASI or a feat (Priority: P1)

**Goal**: the form asks for an ASI or feat exactly when the class level grants one.

**Independent Test**: check every class at every new level. The choice appears only where FR-009 says.

- [X] T025 [P] [US2] Extend tests/levelUpForm.test.ts: the choice shows for Wizard 3 → 4 and Fighter 5 → 6, and not for Fighter 3 adding Rogue; scores at 20 are disabled; Epic Boon shows only at 2024 level 19; "Suggest some for me" leaves the name empty without a problem.
- [X] T026 [US2] In app/components/LevelUpForm.tsx, add the rows ASI or feat, Ability scores and Feat from contracts/level-up-ui.md. Put the two editors in app/components/AdvancementFields.tsx as `AsiFields` and `FeatFields`, so that Stories 4 and 5 can use them. Update the hit point result when Constitution changes. Depends on T022 and T025.
- [X] T027 [US2] Extend tests/e2e/level-up.spec.ts: an ASI of +1/+1 with an odd Constitution shows the larger hit point gain, and is posted; a typed feat with a +1 is posted; Continue without a choice shows the problem and moves focus to it. Depends on T026.

**Checkpoint**: every level can be completed with standard rules.

---

## Phase 7: User Story 5 - Answer the AI's questions freely (Priority: P2)

**Goal**: every question takes a typed answer, and spell questions take several.

**Independent Test**: answer a spell question with two listed spells and one typed. All three are sent as one answer.

- [X] T028 [US5] Rewrite app/components/ClarificationPanel.tsx to the Question table in contracts/level-up-ui.md: a text box always; spells select many, and typed names are split on commas; subclass and other answer on press; feat selects one and shows `FeatFields`' ability increase. Submit is disabled until there is an answer. Options need `aria-pressed` where they stay selected. Back returns to the form. Depends on T026.
- [X] T029 [US5] In app/hooks/useLevelUp.ts, send each answer as `{ kind, question, answer: string[], increase? }` added to the list. "Only `spells` may hold more than one answer." Back to the form clears the answers; a failed request keeps them. Depends on T021 and T028.
- [X] T030 [US5] Extend tests/e2e/level-up.spec.ts: two picked spells and a typed one are posted as one answer; a typed subclass; a suggested feat posted with its increase; a failed answer can be sent again; no overflow at 320px with 12 long options. Depends on T029.

**Checkpoint**: suggested feats, subclasses and spells work from start to finish.

---

## Phase 8: User Story 3 - Review before applying (Priority: P2)

**Goal**: the player sees every change and decides whether to apply it.

**Independent Test**: the listed changes match the applied sheet, and Cancel leaves the character unchanged.

- [X] T031 [P] [US3] Create app/utils/characterDiff.ts and tests/characterDiff.test.ts: `diffCharacters(before, after)` returns the changes in data-model.md ("CharacterChange"), going over every field (research R9). Test: changing any one field of `sampleCaster` gives at least one change; an unknown field appears under Other; lists compare by name, ignoring case; a new class, features, spells, attacks and skills; no changes for identical characters; an internal skill bonus is left out when the visible total is the same.
- [X] T032 [US3] Create app/components/LevelUpReview.tsx to the Review section of contracts/level-up-ui.md, and show it from app/routes/character-generator.tsx. In app/hooks/useLevelUp.ts, a finished level-up now goes to `review`, and only "Apply level-up" saves it, exactly as reviewed. "Back to choices" keeps the choices and clears the answers. Depends on T023 and T031.
- [X] T033 [US3] Extend tests/e2e/level-up.spec.ts: the review lists old and new values; nothing is in browser storage before Apply; Apply gives the listed values on the sheet; Back keeps the form; Cancel leaves the exported JSON identical; focus is on the review's heading; no overflow at 320px. Update earlier tests in the file to press Apply. Depends on T032.

**Checkpoint**: Stories 1, 2, 3 and 5 can be released together.

---

## Phase 9: User Story 4 - DM house rules (Priority: P2)

**Goal**: a switch, off by default, for "Both" and a DM bonus.

**Independent Test**: nothing about house rules shows with the switch off. With it on, take both at level 4, then a bonus feat at level 5.

- [X] T034 [US4] In app/components/LevelUpForm.tsx, add the rows DM house rules, Both ASI and feat, and DM bonus from contracts/level-up-ui.md, reusing `AsiFields` and `FeatFields`. Turning the switch off sets `dmBonus` to null, and `both` back to no choice. Extend tests/levelUpForm.test.ts: off at the start with neither option in the page; both shown when on; only the DM bonus at a level that grants nothing. Depends on T026.
- [X] T035 [US4] Extend tests/e2e/level-up.spec.ts: "Both" at level 4 posts both; a DM bonus feat at level 5; switching off removes them from what is posted; two feats to suggest are asked one after the other. Depends on T030 and T034.

**Checkpoint**: house rules work.

---

## Phase 10: User Story 6 - Choose the rules edition (Priority: P3)

**Goal**: 2024 by default, with 2014 remembered for the character.

**Independent Test**: level a character under 2014, export and import it. The next level-up starts on 2014.

- [X] T036 [US6] In app/components/LevelUpForm.tsx, add the Rules row from contracts/level-up-ui.md. Switching to 2014 at level 19 drops an Epic Boon and keeps the other choices. Extend tests/levelUpForm.test.ts for both starting editions. Depends on T026.
- [X] T037 [US6] Extend tests/e2e/level-up.spec.ts: a character without an edition starts on 2024; one levelled under 2014 starts on 2014 after a reload, and after export and import. Depends on T033 and T036.

**Checkpoint**: all stories work.

---

## Phase 11: Polish & Cross-Cutting Concerns

- [X] T038 [P] Update README.md: the Level up step in the usage list, and what the AI returns for a level-up. Mention the rules edition and the DM house rules switch.
- [X] T039 [P] Add a line to specs/005-play-style-suggestion/contracts/level-up-ui.md and specs/004-faster-character-generation/contracts/api-character.md saying that feature 008 replaces their level-up flow.
- [X] T040 Search app/ for what is no longer used (`levelUpMessages`, `messages` history, old props) and remove it. Then run `pnpm check`. Everything must pass.
- [X] T041 Do steps 2 and 3 of specs/008-guided-level-up/quickstart.md in the running app, including at 320px wide, and look at screenshots of the form, question and review.
- [ ] T042 Do step 4 of specs/008-guided-level-up/quickstart.md with a real OpenRouter key. If a free model skips spell questions or chosen spells, adjust the prompt in app/utils/characterPrompt.ts. If no key is available, say so and leave this open.

---

## Dependencies & Execution Order

```text
Setup (T001) → Foundational (T002–T004)
  ├─ US7 spell slots (T005–T007)                      releasable alone
  └─ Rules and server (T008–T016)
       └─ US1 (T017–T024) → US2 (T025–T027)
                               ├─ US5 (T028–T030)
                               ├─ US3 (T031–T033)     T031 can start any time after T002
                               ├─ US4 (T034–T035)     T035 also needs US5
                               └─ US6 (T036–T037)     T037 also needs US3
Polish (T038–T042) comes last
```

- T006 and T008 both change app/utils/characterUtils.ts. If they are done at the same time, expect to merge them.
- US2, US4 and US6 all change app/components/LevelUpForm.tsx, and most stories extend tests/e2e/level-up.spec.ts. Do them one after another.

## Parallel Examples

```text
After T004:   Story 7 (T005 → T007)  |  T009 levelUpRules tests
Story 1:      T017 starting choices tests  |  T018 form tests
Stories 5/3:  T028 question panel  |  T031 characterDiff
Polish:       T038 README  |  T039 older contracts
```

## Implementation Strategy

1. **First release: spell slots.** T001 to T007. It is small and fixes sheets people have now.
2. **MVP: Stories 1 and 2 with the rules and server** (T008 to T027). Test it, but don't release it: suggested feats need Story 5, and the review is the safeguard on what the AI adds.
3. **Second release:** add Stories 5 and 3 (T028 to T033).
4. **Third release:** house rules, edition choice and polish (T034 to T042). Until then, every level-up uses the 2024 rules.
