/** Dice of one size, and what is added to their sum. Plain data. */
export interface Dice {
  /** 0 for a fixed amount, which is then the modifier. */
  count: number;
  /** 0 without dice. */
  faces: number;
  modifier: number;
}

/** What was thrown, and what it gave. Plain data. */
export interface DiceRoll {
  dice: Dice;
  /** The face of each die, in the order thrown. */
  rolls: number[];
  /** The sum of the rolls and of the modifier; may be negative. */
  total: number;
}

/** Throws one die: returns an integer from 1 to `faces`. */
export type Roller = (faces: number) => number;
