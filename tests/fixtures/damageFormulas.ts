/** The examples in specs/008-correct-roll-numbers/contracts/damage-formula.md, and a few more. */

/** `breakdown` is what the dice in `dice` give, in order. */
export const READABLE: {
  text: string;
  min: number;
  max: number;
  dice?: number[];
  breakdown?: string;
}[] = [
  { text: '1d8 + 4 slashing', min: 5, max: 12, dice: [5], breakdown: '[5] + 4 = 9' },
  { text: '1d8', min: 1, max: 8, dice: [5], breakdown: '[5] = 5' },
  {
    text: '1d8 + 4 slashing + 2d6 fire',
    min: 7,
    max: 24,
    dice: [5, 3, 6],
    breakdown: '[5] + 4 slashing + [3 + 6] fire = 18',
  },
  { text: '1d6 + 1d4 + 3', min: 5, max: 13, dice: [5, 2], breakdown: '[5] + [2] + 3 = 10' },
  { text: '1 + 3 bludgeoning', min: 4, max: 4, dice: [], breakdown: '1 + 3 = 4' },
  { text: '70', min: 70, max: 70, dice: [], breakdown: '70' },
  {
    text: '1d8 + 3 slashing (+2 while raging)',
    min: 4,
    max: 11,
    dice: [5],
    breakdown: '[5] + 3 = 8 (not included: +2 while raging)',
  },
  { text: '1d4 - 3', min: 0, max: 1, dice: [1], breakdown: "[1] - 3 = 0 (can't go below 0)" },
  { text: '2d6 fire or cold', min: 2, max: 12, dice: [3, 6], breakdown: '[3 + 6] = 9' },
  { text: '1d8 - 1d4', min: 0, max: 7, dice: [5, 2], breakdown: '[5] - [2] = 3' },
  { text: '1d8 + 0 slashing', min: 1, max: 8, dice: [5], breakdown: '[5] = 5' },
  { text: 'd8+3', min: 4, max: 11 },
  { text: '1D8+3 Slashing', min: 4, max: 11 },
  { text: '1d8+3slashing', min: 4, max: 11 },
  { text: '1d8 magical slashing', min: 1, max: 8 },
  { text: '1d8 plus 2', min: 3, max: 10 },
  { text: '1d4 − 3', min: 0, max: 1 },
  { text: '1d8 bludgeoning/piercing', min: 1, max: 8 },
  { text: '1d8 + 3 slashing (1d10 + 3 two-handed)', min: 4, max: 11 },
  { text: '2d4 + 2 hit points', min: 4, max: 10 },
];

export const REFUSED = [
  '',
  '   ',
  'special',
  'varies',
  'half',
  '—',
  'weapon damage',
  '1d8 + STR slashing',
  '1d8 + PB',
  '2d6 per level',
  '1d8 slashing or 1d10',
  '1d8 1d6',
  '1d8 x 2',
  '1d8 +',
  '1d8+3+',
  '+',
  '1d',
  '2d6 + 1d',
  '0d6',
  '101d6',
  '1d1',
  '1d1001',
  '1d6.5',
  '1d8 + (3',
  '1d8 + 3)',
  '(1d8)',
];
