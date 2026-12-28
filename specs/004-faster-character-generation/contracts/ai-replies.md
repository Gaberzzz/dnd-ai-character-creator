# Contract: what the model must return

> **Level-ups changed in [feature 008](../../008-guided-level-up/contracts/api-character.md).** It changes the level-up replies described here.

The system prompts in `app/utils/characterPrompt.ts` state these shapes once (FR-008). The server accepts exactly one JSON object per reply. Field rules and merge semantics are in [data-model.md](../data-model.md).

## New character: CharacterDraft

```json
{
  "characterName": "Mira Ashvale",
  "playerName": "",
  "race": "Half-Elf",
  "raceDescription": "2-3 sentences",
  "classes": [{ "name": "Ranger", "subclass": "Gloom Stalker", "level": 5 }],
  "classDescription": "2-3 sentences (single class only, else \"\")",
  "subclassDescription": "2-3 sentences or \"\"",
  "background": "Haunted One",
  "alignment": "Neutral Good",
  "experiencePoints": "6500",
  "strength": "12", "dexterity": "17", "constitution": "14",
  "intelligence": "10", "wisdom": "15", "charisma": "8",
  "armorClass": "15", "speed": "30 ft", "hitPointMaximum": "44", "hitDice": "5d10",
  "initiativeBonus": 0,
  "skillProficiencies": ["stealth", "perception", "survival", "insight"],
  "expertise": [],
  "savingThrowProficiencies": ["strength", "dexterity"],
  "personalityTraits": "…", "ideals": "…", "bonds": "…", "flaws": "…",
  "features": [{ "name": "Dread Ambusher", "description": "…", "category": "class" }],
  "equipment": "Longbow, 20 arrows, studded leather, …",
  "attacks": [{ "name": "Longbow", "atkBonus": "+6", "damage": "1d8 + 3 piercing" }],
  "cantrips": [],
  "spells": [{ "name": "Hunter's Mark", "level": 1 }, { "name": "Pass without Trace", "level": 2 }],
  "spellcastingAbility": "WIS",
  "cp": "0", "sp": "0", "ep": "0", "gp": "45", "pp": "0"
}
```

The model must **not** send `…Mod` fields, `skills`, `savingThrows`, `initiative`, `proficiencyBonus`, `spellSaveDC`, `spellAttackBonus` or spell details. If it does, they are ignored and recalculated.

## Level-up: LevelUpChangeSet

```json
{
  "type": "levelUp",
  "set": {
    "classes": [{ "name": "Rogue", "subclass": "Arcane Trickster", "level": 3 }],
    "hitPointMaximum": "24",
    "hitDice": "3d8",
    "spellcastingAbility": "INT"
  },
  "add": {
    "features": [{ "name": "Mage Hand Legerdemain", "description": "…", "category": "class" }],
    "cantrips": [{ "name": "Mage Hand" }, { "name": "Minor Illusion" }],
    "spells": [{ "name": "Disguise Self", "level": 1 }]
  },
  "remove": {}
}
```

`add` and `remove` keys are all optional (see data-model.md).

## Level-up: Clarification (unchanged)

```json
{ "type": "clarification", "question": "Choose your Roguish Archetype", "options": ["Thief", "Assassin", "Arcane Trickster", "Swashbuckler"], "context": "Rogue 3 grants a subclass." }
```

`options: []` means a free-text answer.

## Parsing order

1. Parse as JSON. If that fails, take the first code block or the outermost `{…}` and remove trailing commas (the existing fallback).
2. `type === 'clarification'`: pass the reply through.
3. `type === 'levelUp'`, or a level-up request whose reply has a `set` key: merge it.
4. Otherwise, when no `existingCharacter` was sent, treat it as a CharacterDraft.
5. Anything else: 500, with "Failed to parse character data".
