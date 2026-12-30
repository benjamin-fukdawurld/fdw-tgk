import ambush from './ambush.js';
import dice from './dice.js';
import duel from './duel.js';
import map from './map.js';

/** What the live examples of the tutorials print. */
async function output(run: (log: (line: string) => void) => Promise<void>) {
  const lines: string[] = [];
  await run((line) => lines.push(line));
  return lines;
}

describe('the live examples', () => {
  it('duel: plays turn after turn, until one is left', async () => {
    expect(await output(duel)).toEqual([
      'knight 11, goblin 3',
      'Round 1, knight is done; next: goblin',
      'knight 7, goblin 3',
      'Round 1, goblin is done; next: knight',
      'knight 6, goblin -1',
      'Round 2, knight is done; next: knight',
      'knight wins',
    ]);
  });

  it('ambush: refuses an action, stuns, joins, then undoes a turn', async () => {
    expect(await output(ambush)).toEqual([
      'Shot 1: success',
      'Shot 2: failure',
      'archer played, 0 arrow(s) left',
      'The guard is stunned',
      'guard played, 0 arrow(s) left',
      'Round 2: wolf',
      'Error: the bow broke',
      'Still wolf, 5 arrows',
    ]);
  });

  it('map: measures, looks, then walks through the mud', async () => {
    expect(await output(map)).toEqual([
      'Distance: 4',
      'In sight: false',
      'Path: (1,2) (2,3) (3,4) (4,3) (4,2) (5,1), for 8',
      'Within 5: 16 cells, 0 beyond the wall',
    ]);
  });

  it('dice: loaded, random, then changed', async () => {
    expect(await output(dice)).toEqual([
      '2d6+3: [4, 1] = 8',
      expect.stringMatching(/^2d6\+3: \[[1-6], [1-6]\] = \d+$/),
      '2d8+2',
    ]);
  });
});
