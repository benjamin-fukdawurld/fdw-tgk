import type { Dice, DiceRoll, Roller } from './types.js';

const NOTATION = /^(\d*)d(\d+)(?:([+-])(\d+))?$/i;
const FIXED = /^-?\d+$/;

/** Returns the dice, checked and stripped of any other field. */
function checked({ count, faces, modifier }: Dice): Dice {
  if (!Number.isSafeInteger(count) || count < 0) {
    throw new Error(`Invalid number of dice: ${count}`);
  }
  const thrown = count > 0;
  if (thrown && (!Number.isSafeInteger(faces) || faces < 2)) {
    throw new Error(`Invalid number of faces: ${faces}`);
  }
  if (!Number.isSafeInteger(modifier)) {
    throw new Error(`Invalid modifier: ${modifier}`);
  }
  return { count, faces: thrown ? faces : 0, modifier };
}

/**
 * Reads `2d6+3`, `1d8-1`, `d20`, or `3` for a fixed amount, without dice; throws
 * on anything else.
 */
export function parseDice(notation: string): Dice {
  if (FIXED.test(notation)) {
    // Not a negative zero.
    return checked({ count: 0, faces: 0, modifier: Number(notation) + 0 });
  }
  const match = NOTATION.exec(notation);
  if (!match) {
    throw new Error(
      `Invalid dice: "${notation}" (expected "2d6+3", "d20" or "3")`,
    );
  }
  const [, count, faces, sign, modifier = '0'] = match;
  if (count !== '' && Number(count) === 0) {
    throw new Error('Invalid number of dice: 0');
  }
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
  if (count === 0) return `${modifier}`;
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
