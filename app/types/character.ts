export interface Feature {
  name: string;
  description: string;
  category?: string;
}

export interface CharacterClass {
  name: string;
  subclass: string;
  level: number;
  description?: string;
}

export interface CharacterData {
  characterName: string;
  playerName: string;
  race: string;
  raceDescription: string;
  classes?: CharacterClass[];
  class?: string;
  classDescription?: string;
  level?: string;
  subclass?: string;
  subclassDescription?: string;
  background: string;
  alignment: string;
  experiencePoints: string;
  strength: string;
  strengthMod: string;
  dexterity: string;
  dexterityMod: string;
  constitution: string;
  constitutionMod: string;
  intelligence: string;
  intelligenceMod: string;
  wisdom: string;
  wisdomMod: string;
  charisma: string;
  charismaMod: string;
  armorClass: string;
  /** The total, such as "+5". Read it with `initiativeOf`, which also covers older characters. */
  initiative: string;
  /** Added to the Dexterity modifier. Can be negative. Absent on older characters. */
  initiativeBonus?: number;
  speed: string;
  hitPointMaximum: string;
  currentHitPoints: string;
  temporaryHitPoints: string;
  /**
   * Present only at 0 hit points, with at least one mark. `outright` means a hit killed them
   * whatever the marks. Read it with `lifeState`.
   */
  deathSaves?: { successes: number; failures: number; outright?: true };
  /** Keys from `CONDITIONS`, in the order switched on. Absent when there are none. */
  conditions?: string[];
  /** 1 to 6. Absent when there is none. */
  exhaustion?: number;
  /**
   * The one spell the character concentrates on, by the name it was cast with. Present only above
   * 0 hit points. `level` is absent for a cantrip or an unknown level. `saves` has the damage of
   * each hit that still needs a save, oldest first, and is absent when there are none.
   */
  concentratingOn?: { spell: string; level?: number; saves?: number[] };
  /** Absent when the character doesn't have it. */
  inspiration?: true;
  hitDice: string;
  spentHitDice?: { [dieSides: string]: number };
  proficiencyBonus: string;
  personalityTraits: string;
  ideals: string;
  bonds: string;
  flaws: string;
  /** Advice on playing the current build. Absent on older characters. */
  playStyle?: string;
  features: Feature[];
  featuresAndTraits: string;
  equipment: string;
  attacks: Array<{
    name: string;
    atkBonus: string;
    damage: string;
  }>;
  skills: { [key: string]: { proficient: boolean; value: string; bonus?: number } };
  savingThrows: { [key: string]: { proficient: boolean; value: string; bonus?: number } };
  cantrips: Array<{
    name: string;
    level: string;
    school: string;
    castingTime: string;
    range: string;
    duration: string;
    description: string;
    damage?: string;
    saveDC?: string;
    concentration?: boolean;
    ritual?: boolean;
    components?: string;
    attackType?: 'attack' | 'save' | 'auto-hit' | 'none';
    altDamage?: string;
    higherLevels?: string;
  }>;
  spells: Array<{
    name: string;
    level: string;
    school: string;
    castingTime: string;
    range: string;
    duration: string;
    description: string;
    damage?: string;
    saveDC?: string;
    concentration?: boolean;
    ritual?: boolean;
    components?: string;
    attackType?: 'attack' | 'save' | 'auto-hit' | 'none';
    altDamage?: string;
    higherLevels?: string;
  }>;
  spellcastingAbility: string;
  spellSaveDC: string;
  spellAttackBonus: string;
  usedSpellSlots?: { [level: string]: number };
  usedSorceryPoints?: number;
  cp: string;
  sp: string;
  ep: string;
  gp: string;
  pp: string;
}

/** Sets one field of the character; the value must match that field's type. */
export type CharacterChangeHandler = <K extends keyof CharacterData>(
  key: K,
  value: CharacterData[K],
) => void;
