import type { CharacterData } from '~/types/character';
import { sampleCharacter } from './sampleCharacter';

/** The table in specs/008-correct-roll-numbers/research.md, R4. */
export const INITIATIVE: [
  situation: string,
  dexterity: string,
  initiative: string,
  bonus: number | undefined,
  total: number,
][] = [
  ['older, with Alert', '10', '+5', undefined, 5],
  ['generated, with Alert', '10', '+5', 5, 5],
  ['generated, then edited in the old app', '10', '+9', 5, 9],
  ['generated, then Dexterity raised in the old app', '14', '+5', 5, 7],
  ['lowered by the player', '10', '-1', -1, -1],
  ['older, out of date after Dexterity was raised', '18', '+3', undefined, 4],
  ['cleared by the player', '14', '', 0, 2],
  ['not a number', '14', 'fast', undefined, 2],
  ['written with a minus sign', '8', '−1', undefined, -1],
];

export const withInitiative = (
  dexterity: string,
  initiative: string,
  initiativeBonus?: number,
): CharacterData => ({
  ...structuredClone(sampleCharacter),
  dexterity,
  initiative,
  ...(initiativeBonus === undefined ? {} : { initiativeBonus }),
});
