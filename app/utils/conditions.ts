import type { CharacterData } from '~/types/character';

/**
 * The conditions a player can switch on, with reminders of the 2024 rules in our own words. They
 * only remind: no roll, speed or hit point changes because of them.
 */
export const CONDITIONS: readonly { key: string; name: string; reminder: string }[] = [
  {
    key: 'blinded',
    name: 'Blinded',
    reminder:
      "You can't see, and checks that need sight fail. Attacks against you have advantage, and yours have disadvantage.",
  },
  {
    key: 'charmed',
    name: 'Charmed',
    reminder:
      "You can't attack the charmer or harm them with abilities or magic. They have advantage on social checks with you.",
  },
  {
    key: 'deafened',
    name: 'Deafened',
    reminder: "You can't hear, and checks that need hearing fail.",
  },
  {
    key: 'frightened',
    name: 'Frightened',
    reminder:
      "Disadvantage on ability checks and attacks while you can see the source. You can't willingly move closer to it.",
  },
  {
    key: 'grappled',
    name: 'Grappled',
    reminder:
      'Speed 0. Disadvantage on attacks against anyone but the grappler, who can drag you along.',
  },
  {
    key: 'incapacitated',
    name: 'Incapacitated',
    reminder:
      'No actions, bonus actions, reactions or speech. Concentration ends. Disadvantage on initiative.',
  },
  {
    key: 'invisible',
    name: 'Invisible',
    reminder:
      'Advantage on initiative. Attacks against you have disadvantage and yours have advantage, unless the other creature can see you.',
  },
  {
    key: 'paralyzed',
    name: 'Paralyzed',
    reminder:
      'Incapacitated, speed 0. Strength and Dexterity saves fail. Attacks against you have advantage, and hits within 5 feet are crits.',
  },
  {
    key: 'petrified',
    name: 'Petrified',
    reminder:
      "Incapacitated, speed 0. Strength and Dexterity saves fail. Attacks against you have advantage. You resist all damage and can't be poisoned.",
  },
  {
    key: 'poisoned',
    name: 'Poisoned',
    reminder: 'Disadvantage on attacks and ability checks.',
  },
  {
    key: 'prone',
    name: 'Prone',
    reminder:
      'Crawl, or spend half your speed to stand. Your attacks have disadvantage. Attacks against you: advantage within 5 feet, otherwise disadvantage.',
  },
  {
    key: 'restrained',
    name: 'Restrained',
    reminder:
      'Speed 0. Attacks against you have advantage, and yours have disadvantage. Disadvantage on Dexterity saves.',
  },
  {
    key: 'stunned',
    name: 'Stunned',
    reminder:
      'Incapacitated. Strength and Dexterity saves fail. Attacks against you have advantage.',
  },
  {
    key: 'unconscious',
    name: 'Unconscious',
    reminder:
      'Incapacitated, prone and unaware, speed 0. Strength and Dexterity saves fail. Attacks against you have advantage, and hits within 5 feet are crits.',
  },
];

export const MAX_EXHAUSTION = 6;

export function exhaustionReminder(level: number): string {
  if (level <= 0) return 'Each level: −2 to d20 tests and −5 feet of speed. Level 6 is death.';
  if (level >= MAX_EXHAUSTION) return 'At level 6 the character dies.';
  return `−${level * 2} to d20 tests and −${level * 5} feet of speed.`;
}

/** The names of everything that is on, exhaustion first. */
export function activeStatus(c: CharacterData): string[] {
  return [
    ...(c.exhaustion ? [`Exhaustion ${c.exhaustion}`] : []),
    ...(c.conditions ?? []).map((key) => CONDITIONS.find((x) => x.key === key)?.name ?? key),
  ];
}
