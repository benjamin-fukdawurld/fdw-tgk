import type { Roller } from './types.js';

/** Throws dice at random; `random` returns a number in [0, 1). */
export function randomRoller(random: () => number = Math.random): Roller {
  return (faces) => Math.floor(random() * faces) + 1;
}

/**
 * Gives these faces, in this order, whatever the dice: for tests and examples.
 * Throws when there are none left.
 */
export function loadedRoller(rolls: readonly number[]): Roller {
  const left = [...rolls];
  return (faces) => {
    const roll = left.shift();
    if (roll === undefined) {
      throw new Error(`No roll left for a d${faces}`);
    }
    return roll;
  };
}
