# Quickstart: Validate Guided Level-Up Decisions

## Prerequisites

- Node 22, and `pnpm install`
- For step 4 only: an OpenRouter API key

## 1. Automated checks

```bash
pnpm check
```

**Expected**: everything passes, offline. The new tests cover:
- the ASI or feat choice for 13 classes × 20 levels × 2 editions;
- the hit point examples in [data-model.md](./data-model.md#applying-a-level-up) and the spec;
- AI replies with wrong levels, hit points and scores, which must have no effect;
- the review listing every difference, and Cancel leaving the character unchanged.

## 2. The form, without AI

Run `pnpm dev`, import a character, and press Level Up. Nothing here needs a key.

| Try | Expected |
|---|---|
| Fighter 3 / Rogue 1, level Rogue | No ASI or feat choice |
| Fighter 5, level Fighter | ASI or feat choice |
| Fighter with INT 10, add Wizard | Warning; Continue needs "My DM allows this" |
| Roll of 11 on a d10 | Error with the range 1 to 10 |
| Fighter 5 → 6, average, CON 15 → 16 | Hit points rise by 14 |
| House rules on, choose Both, then off | Both is gone, and a choice is needed again |
| Fighter 18 → 19, switch 2024 to 2014 | Epic Boon disappears |

Repeat at 320px wide. Nothing should overflow.

## 3. Old and exported characters

1. Import a character exported before this feature. The form starts on 2024.
2. Level it under 2014, export it, and import the file. The form starts on 2014.

3. Open a Ranger 5. The Spells tab shows four 1st-level and two 2nd-level slots, and so do both PDFs.

## 4. With the AI

Use Free models, then repeat one case on the paid model.

| Level-up | Expected |
|---|---|
| Fighter 2 → 3 | Asks for a subclass. A typed answer is used. |
| Wizard 4 → 5 | Asks for spells. Two picked and one typed are all added. |
| Wizard 3 → 4, feat, "Suggest some for me" | Offers feats and asks about an ability score increase |
| Fighter 4, add Wizard | Offers cantrips and 1st-level spells only |
| Fighter 3 → 4, house rules, Both | The review shows the ASI and the feat |

For each, check that the review matches the sheet after Apply. Then run one more and press Cancel in the review: the sheet must be as it was.
