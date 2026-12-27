# Contract: `playStyle` in AI replies

This adds to [004's AI reply contract](../../004-faster-character-generation/contracts/ai-replies.md). Everything not mentioned here is unchanged. Handling rules are in [data-model.md](../data-model.md).

## New character

`playStyle` is the last key:

```json
{
  "characterName": "Mira Ashvale",
  "…": "all existing fields",
  "pp": "0",
  "playStyle": "You are a ranged striker who opens fights from hiding. Cast Hunter's Mark on the toughest enemy, then fire your Longbow each turn and move so you are hard to reach. Dread Ambusher makes your first turn your strongest, so act early. Outside combat, scout ahead, track enemies and use Pass without Trace to sneak the whole party past danger."
}
```

## Level-up

`playStyle` is a top-level key, after `remove`:

```json
{
  "type": "levelUp",
  "set": { "…": "…" },
  "add": { "…": "…" },
  "remove": {},
  "playStyle": "…"
}
```

## What the prompts must say

Both prompts:
- one paragraph of at most 120 words, addressed to the player;
- cover the combat role, a typical turn in combat, and strengths outside combat;
- name only features, spells, cantrips and attacks the character has;
- for more than one class, explain how to use them together.

New character only: follow any way of playing the player asked for.

Level-up only: always include `playStyle`, written for the character after the level-up, even though unchanged fields are otherwise left out. Keep the approach of the existing play style (e.g. avoiding killing) unless the level-up request changes it. A clarification reply does not include it.

## Browser-facing response

`POST /api/character` keeps its shape. The character JSON inside it may now contain `playStyle`.
