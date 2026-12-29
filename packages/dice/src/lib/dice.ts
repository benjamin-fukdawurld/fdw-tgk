import type { Dice, DiceRoll, Roller } from './types.js';

const NOTATION = /^(\d*)d(\d+)(?:([+-])(\d+))?$/i;

/** Returns the dice, checked and stripped of any other field. */
function checked({ count, faces, modifier }: Dice): Dice {
  if (!Number.isSafeInteger(count) || count < 1) {
    throw new Error(`Invalid number of dice: ${count}`);
  }
  if (!Number.isSafeInteger(faces) || faces < 2) {
    throw new Error(`Invalid number of faces: ${faces}`);
  }
  if (!Number.isSafeInteger(modifier)) {
    throw new Error(`Invalid modifier: ${modifier}`);
  }
  return { count, faces, modifier };
}

/** Reads `2d6+3`, `1d8-1` or `d20`; throws on anything else. */
export function parseDice(notation: string): Dice {
  const match = NOTATION.exec(notation);
  if (!match) {
    throw new Error(`Invalid dice: "${notation}" (expected "2d6+3" or "d20")`);
  }
  const [, count, faces, sign, modifier = '0'] = match;
  return checked({
    count: count === '' ? 1 : Number(count),
    faces: Number(faces),
    // Not `-Number(…)`, which turns `-0` into a negative zero.
    modifier: sign === '-' ? 0 - Number(modifier) : Number(modifier),
  });
}

/** Writes dice the way `parseDice` reads them. */
export function formatDice(dice: Dice): string {
  const { count, faces, modifier } = checked(dice);
  const sign = modifier > 0 ? '+' : '';
  return `${count}d${faces}${modifier === 0 ? '' : `${sign}${modifier}`}`;
}

/** Throws the dice one by one. */
export function rollDice(dice: Dice | string, roller: Roller): DiceRoll {
  const thrown = typeof dice === 'string' ? parseDice(dice) : checked(dice);
  const { count, faces, modifier } = thrown;

  const rolls = Array.from({ length: count }, () => {
    const roll = roller(faces);
    if (!Number.isInteger(roll) || roll < 1 || roll > faces) {
      throw new Error(`The roller gave ${roll} for a d${faces}`);
    }
    return roll;
  });
  const total = rolls.reduce((sum, roll) => sum + roll, modifier);
  return { dice: thrown, rolls, total };
}
