import {
  formatDice,
  loadedRoller,
  parseDice,
  randomRoller,
  rollDice,
  type Roller,
} from '@fdw-tgk/dice';

// A rule of the game: it does not know where the rolls come from.
function strike(roller: Roller): string {
  const { dice, rolls, total } = rollDice('2d6+3', roller);
  return `${formatDice(dice)}: [${rolls.join(', ')}] = ${total}`;
}

export default async function run(log: (line: string) => void) {
  // Loaded dice: always the same story, for a test.
  log(strike(loadedRoller([4, 1])));

  // Real dice: run it again.
  log(strike(randomRoller()));

  // Dice are plain data: change them like any other value.
  const sword = parseDice('1d8+2');
  log(formatDice({ ...sword, count: sword.count * 2 }));
}
