export interface WeaponKind {
  /** Can be used in melee, even if it can also be thrown. */
  melee: boolean;
  ranged: boolean;
  finesse: boolean;
}

const MELEE: WeaponKind = { melee: true, ranged: false, finesse: false };
const FINESSE: WeaponKind = { melee: true, ranged: false, finesse: true };
const RANGED: WeaponKind = { melee: false, ranged: true, finesse: false };

/** A space also matches no space or a hyphen: "long sword" finds "longsword". */
const WEAPONS: [kind: WeaponKind, names: string[]][] = [
  [
    MELEE,
    [
      'club',
      'great club',
      'hand axe',
      'javelin',
      'light hammer',
      'mace',
      'quarter staff',
      'sickle',
      'spear',
      'battle axe',
      'flail',
      'glaive',
      'great axe',
      'great sword',
      'halberd',
      'lance',
      'long sword',
      'maul',
      'morning star',
      'pike',
      'trident',
      'war hammer',
      'war pick',
      // Not a standard weapon, but always melee
      'axe',
      'hammer',
      'staff',
    ],
  ],
  // A plain "sword" or "knife" could be a finesse weapon, so the player decides.
  [FINESSE, ['dagger', 'rapier', 'scimitar', 'short sword', 'whip', 'sword', 'knife']],
  [
    RANGED,
    [
      'light crossbow',
      'hand crossbow',
      'heavy crossbow',
      'short bow',
      'long bow',
      'sling',
      'blow gun',
      'net',
      'pistol',
      'musket',
      'crossbow',
      'bow',
    ],
  ],
  [{ melee: false, ranged: true, finesse: true }, ['dart']],
];

// Longest first, so that "hand crossbow" wins over "crossbow".
const PATTERNS = WEAPONS.flatMap(([kind, names]) => names.map((name) => ({ kind, name })))
  .sort((a, b) => b.name.length - a.name.length)
  .map(({ kind, name }) => ({
    kind,
    pattern: new RegExp(`\\b${name.replace(' ', '[\\s-]?')}s?\\b`, 'i'),
  }));

/** The standard weapon a name contains, such as "Flame Tongue Longsword", or null. */
export function findWeapon(name: string): WeaponKind | null {
  return PATTERNS.find(({ pattern }) => pattern.test(name))?.kind ?? null;
}
