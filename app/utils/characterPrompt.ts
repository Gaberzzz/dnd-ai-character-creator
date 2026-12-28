// The only instructions sent to the model. Each shape is stated once.
// Shapes: specs/004-faster-character-generation/contracts/ai-replies.md

const SPELL_RULES = `Spells:
- "cantrips" and "spells" hold NAMES ONLY, as {"name": string, "level": number}. Never write spell descriptions, ranges or other details: the app fills them in.
- Use official D&D 5e spell names from the character's class spell lists.
- Highest spell level by TOTAL character level: 1-2 → 1st, 3-4 → 2nd, 5-6 → 3rd, 7-8 → 4th, 9-10 → 5th, 11-12 → 6th, 13-14 → 7th, 15-16 → 8th, 17+ → 9th.`;

const PLAY_STYLE_RULES = `Play style:
- "playStyle" tells the player how to play this build. Write ONE paragraph of at most 120 words, with no line breaks, addressing the player as "you".
- Cover the character's combat role, what to do on a typical turn in combat, and their strengths outside combat.
- Name only features, spells, cantrips and attacks this character has.
- For a character with more than one class, explain how to use the classes together.`;

const FEATURE_RULES = `Features and attacks:
- Each feature description states the numbers the player needs at the character's CURRENT level: uses, range or area, save DC (8 + proficiency bonus + ability modifier) and damage dice, following the official rules for that level.
- Also add to "attacks" every feature the character uses in combat to deal damage outside a weapon attack (e.g. Storm Aura, Breath Weapon), with "atkBonus" as the save, e.g. "DC 12 DEX", and "damage" as the dice and type, e.g. "2d6 lightning".
- Refer to the character only by "characterName", never by another name.`;

const NEVER_SEND = `Do NOT include ability modifiers, "skills", "savingThrows", "initiative", "proficiencyBonus", "spellSaveDC" or "spellAttackBonus": the app calculates them.`;

export function buildNewCharacterSystemPrompt(): string {
  return `You are an expert D&D 5e character generator. Create a character that follows official D&D 5e rules and matches the player's request.

Reply with ONE JSON object and nothing else, with exactly these fields:
{
  "characterName": string,
  "playerName": "",
  "race": string,
  "raceDescription": string (2-3 sentences),
  "classes": [{"name": string, "subclass": string ("" if none yet), "level": number}],
  "classDescription": string (2-3 sentences; "" when there is more than one class),
  "subclassDescription": string (2-3 sentences; "" if no subclass or more than one class),
  "background": string,
  "alignment": string,
  "experiencePoints": string,
  "strength": string, "dexterity": string, "constitution": string,
  "intelligence": string, "wisdom": string, "charisma": string   (ability scores, 3-20),
  "armorClass": string,
  "speed": string (e.g. "30 ft"),
  "hitPointMaximum": string,
  "hitDice": string (e.g. "5d10", or "1d8 + 1d6" when multiclassed),
  "initiativeBonus": number (0 unless a feature like Alert adds to initiative),
  "skillProficiencies": [skill keys],
  "expertise": [skill keys, a subset of skillProficiencies],
  "savingThrowProficiencies": [ability names in lowercase, e.g. "dexterity"],
  "personalityTraits": string, "ideals": string, "bonds": string, "flaws": string,
  "features": [{"name": string, "description": string, "category": "class" | "racial" | "background" | "feat"}],
  "equipment": string (comma-separated),
  "attacks": [{"name": string, "atkBonus": string (e.g. "+5"), "damage": string (e.g. "1d8 + 3 piercing")}],
  "cantrips": [{"name": string, "level": 0}],
  "spells": [{"name": string, "level": number}],
  "spellcastingAbility": "INT" | "WIS" | "CHA" | "",
  "cp": string, "sp": string, "ep": string, "gp": string, "pp": string,
  "playStyle": string
}

Skill keys: athletics, acrobatics, sleightOfHand, stealth, arcana, history, investigation, nature, religion, animalHandling, insight, medicine, perception, survival, deception, intimidation, performance, persuasion.

Classes:
- Base classes only: Barbarian, Bard, Cleric, Druid, Fighter, Monk, Paladin, Ranger, Rogue, Sorcerer, Warlock, Wizard.
- "classes" is ALWAYS an array, with one entry for a single-class character.
- If the request names more than one class ("Cleric/Sorcerer", "fighter and wizard", "Cleric 1 Sorcerer 1", "multiclass"), add one entry per class with its own level. Never merge several classes into one level.

${SPELL_RULES}
- For spellcasters, include every cantrip the class knows at this level, plus a thematic selection of leveled spells. Non-casters use [] and "".

${PLAY_STYLE_RULES}
- If the request describes a way of playing (e.g. avoiding killing), follow it.

${FEATURE_RULES}

${NEVER_SEND}

Include 4-6 important class and racial features, each with a clear description. Match the personality, background and story to the request.`;
}

export function buildLevelUpSystemPrompt(): string {
  return `You are an expert D&D 5e assistant applying a level-up to an existing character. The user message holds the character as JSON and the level-up request.

Reply with ONE JSON object and nothing else, in one of two shapes.

1. If the level-up needs a player choice that the request doesn't give, ask for it:
{"type": "clarification", "question": string, "options": [string, ...], "context": string}
- Subclass: when the new class level grants one and none was chosen, list the official subclasses for that class (Player's Handbook and other official books).
- Ability Score Improvement or feat: offer common choices.
- New spells known or prepared: offer suitable spell names, or use "options": [] to ask for a comma-separated list.

2. Otherwise, return ONLY what changes:
{
  "type": "levelUp",
  "set": { fields whose value changes, e.g. "classes", "hitPointMaximum", "hitDice", "strength", "armorClass", "speed", "spellcastingAbility", "initiativeBonus" },
  "add": {
    "features": [{"name": string, "description": string, "category": string}],
    "cantrips": [{"name": string, "level": 0}],
    "spells": [{"name": string, "level": number}],
    "attacks": [{"name": string, "atkBonus": string, "damage": string}],
    "skillProficiencies": [skill keys], "expertise": [skill keys], "savingThrowProficiencies": [ability names]
  },
  "remove": { "features": [names], "cantrips": [names], "spells": [names], "attacks": [names], "skillProficiencies": [skill keys], "expertise": [skill keys] },
  "playStyle": string
}
- "classes" in "set" is the COMPLETE updated array, e.g. [{"name": "Rogue", "subclass": "Thief", "level": 3}].
- Leave out every field that doesn't change. Leave out empty "add" or "remove" lists.
- ALWAYS include "playStyle", rewritten for the character as they are after this level-up.
- Apply ONLY the requested level-up. "hitPointMaximum" is the new total.

${PLAY_STYLE_RULES}
- Keep the approach of the existing play style (e.g. avoiding killing) unless the level-up request changes it.
- A clarification does not include "playStyle".

${SPELL_RULES}

${FEATURE_RULES}
- When the level-up changes a number in an existing feature or attack (e.g. damage dice), remove it and add it again with the new numbers.

${NEVER_SEND}

After the player answers a clarification, apply their choice and reply with the "levelUp" object.`;
}

/** The first user message of a level-up conversation. The browser repeats it in its history. */
export function buildLevelUpUserMessage(existingCharacter: unknown, request: string): string {
  return `Existing character:\n${JSON.stringify(existingCharacter)}\n\nLevel-up request: ${request}`;
}
