import * as fc from 'fast-check';
import {
  createCursor,
  join,
  leave,
  moveBefore,
  nextTurn,
  playAgain,
  rejoin,
  swap,
} from './cursor.js';
import type { TurnCursor } from './types.js';

const ids = ({ order }: TurnCursor) => order.map(({ id }) => id);

/** The cursor once its turn is over, as `Turn` moves it. */
function advance(cursor: TurnCursor): TurnCursor {
  const next = nextTurn(cursor);
  return {
    ...cursor,
    current: next?.id ?? null,
    round: next?.round ?? cursor.round,
  };
}

const trio = () =>
  createCursor([
    { id: 'low', initiative: 5 },
    { id: 'high', initiative: 20 },
    { id: 'mid', initiative: 10 },
  ]);

describe('createCursor', () => {
  it('sorts by descending initiative and starts at the top', () => {
    expect(trio()).toEqual({
      order: [
        { id: 'high', initiative: 20, left: false },
        { id: 'mid', initiative: 10, left: false },
        { id: 'low', initiative: 5, left: false },
      ],
      current: 'high',
      round: 1,
    });
  });

  it('keeps the order given for equal initiatives', () => {
    const cursor = createCursor([
      { id: 'b', initiative: 10 },
      { id: 'a', initiative: 10 },
      { id: 'top', initiative: 11 },
      { id: 'c', initiative: 10 },
    ]);
    expect(ids(cursor)).toEqual(['top', 'b', 'a', 'c']);
  });

  it('has no current participant when empty', () => {
    expect(createCursor([])).toEqual({ order: [], current: null, round: 1 });
  });

  it('keeps nothing but the id and the initiative', () => {
    const creature = { id: 'a', initiative: 1, hp: 12 };
    expect(createCursor([creature]).order).toEqual([
      { id: 'a', initiative: 1, left: false },
    ]);
  });

  it('refuses the same id twice', () => {
    const twice = [
      { id: 'a', initiative: 1 },
      { id: 'a', initiative: 2 },
    ];
    expect(() => createCursor(twice)).toThrow('"a" already takes part');
  });

  it.each([NaN, Infinity, -Infinity])(
    'refuses %s as an initiative',
    (initiative) => {
      expect(() => createCursor([{ id: 'a', initiative }])).toThrow(RangeError);
    },
  );
});

describe('join', () => {
  it.each([
    ['higher', 30, ['new', 'high', 'mid', 'low']],
    ['equal', 10, ['high', 'mid', 'new', 'low']],
    ['lower', 1, ['high', 'mid', 'low', 'new']],
  ])('places a newcomer of %s initiative', (_, initiative, expected) => {
    const cursor = trio();
    const joined = join(cursor, { id: 'new', initiative });
    expect(ids(joined)).toEqual(expected);
    expect(joined.current).toBe('high');
    // The cursor given is left untouched.
    expect(cursor).toEqual(trio());
  });

  it('gives the turn to the first newcomer after everyone has left', () => {
    const empty = advance(
      leave(createCursor([{ id: 'a', initiative: 1 }]), 'a'),
    );
    const joined = join(empty, { id: 'b', initiative: 0 });
    expect(joined).toMatchObject({ current: 'b', round: 1 });
    // The next one waits.
    expect(join(joined, { id: 'c', initiative: 9 }).current).toBe('b');
  });

  it('refuses an id already known, even of someone who has left', () => {
    const cursor = leave(trio(), 'mid');
    const again = { id: 'mid', initiative: 3 };
    expect(() => join(cursor, again)).toThrow('"mid" already takes part');
  });
});

describe('leave', () => {
  it('marks the participant, and does not move the pointer', () => {
    const cursor = trio();
    const left = leave(cursor, 'high');
    expect(left.order[0]).toEqual({ id: 'high', initiative: 20, left: true });
    expect(left).toMatchObject({ current: 'high', round: 1 });
    expect(cursor).toEqual(trio());
  });

  it('changes nothing the second time', () => {
    const left = leave(trio(), 'mid');
    expect(leave(left, 'mid')).toEqual(left);
  });

  it('refuses an unknown id', () => {
    expect(() => leave(trio(), 'ghost')).toThrow('"ghost" does not take part');
  });
});

describe('rejoin', () => {
  it('brings back a participant at the same place', () => {
    const cursor = trio();
    const left = leave(cursor, 'mid');
    expect(rejoin(left, 'mid')).toEqual(cursor);
    expect(left.order[1].left).toBe(true);
    expect(rejoin(cursor, 'mid')).toEqual(cursor);
  });

  it('gives a turn in this round only below the current participant', () => {
    const cursor = { ...trio(), current: 'mid' };
    const below = rejoin(leave(cursor, 'low'), 'low');
    expect(nextTurn(below)).toEqual({ id: 'low', round: 1 });
    const above = rejoin(leave(cursor, 'high'), 'high');
    expect(nextTurn(above)).toEqual({ id: 'low', round: 1 });
  });

  it('gives the turn when all had left', () => {
    const empty = { ...leave(trio(), 'mid'), current: null };
    expect(rejoin(empty, 'mid')).toMatchObject({ current: 'mid', round: 1 });
  });

  it('refuses an unknown id', () => {
    expect(() => rejoin(trio(), 'ghost')).toThrow('"ghost" does not take part');
  });
});

describe('moveBefore', () => {
  it('takes the place and the initiative, and keeps the rest', () => {
    const cursor = leave(trio(), 'low');
    const moved = moveBefore(cursor, 'low', 'mid');
    expect(moved).toEqual({
      ...cursor,
      order: [
        cursor.order[0],
        { id: 'low', initiative: 10, left: true },
        cursor.order[1],
      ],
    });
    expect(ids(cursor)).toEqual(['high', 'mid', 'low']);
  });

  it('gives no second turn in the round, up or down the list', () => {
    const cursor = { ...trio(), current: 'mid' };
    expect(nextTurn(moveBefore(cursor, 'low', 'mid'))).toEqual({
      id: 'high',
      round: 2,
    });
    const down = moveBefore(cursor, 'high', 'mid');
    expect(ids(down)).toEqual(['high', 'mid', 'low']);
    expect(nextTurn(down)).toEqual({ id: 'low', round: 1 });
  });

  it('refuses the one who plays, itself and unknown ids', () => {
    expect(() => moveBefore(trio(), 'high', 'low')).toThrow(
      '"high" cannot move during its own turn',
    );
    expect(() => moveBefore(trio(), 'low', 'low')).toThrow('"low"');
    expect(() => moveBefore(trio(), 'ghost', 'low')).toThrow('"ghost"');
    expect(() => moveBefore(trio(), 'low', 'ghost')).toThrow('"ghost"');
  });
});

describe('swap', () => {
  it('exchanges the places and the initiatives, and nothing else', () => {
    const cursor = leave({ ...trio(), current: 'mid' }, 'low');
    expect(swap(cursor, 'low', 'high')).toEqual({
      ...cursor,
      order: [
        { id: 'low', initiative: 20, left: true },
        cursor.order[1],
        { id: 'high', initiative: 5, left: false },
      ],
    });
    expect(swap(cursor, 'high', 'low')).toEqual(swap(cursor, 'low', 'high'));
    expect(ids(cursor)).toEqual(['high', 'mid', 'low']);
  });

  it('refuses the one who plays, itself and unknown ids', () => {
    for (const [a, b] of [
      ['high', 'low'],
      ['low', 'high'],
    ] as const) {
      expect(() => swap(trio(), a, b)).toThrow(
        '"high" cannot move during its own turn',
      );
    }
    expect(() => swap(trio(), 'low', 'low')).toThrow('its own place');
    expect(() => swap(trio(), 'low', 'ghost')).toThrow('"ghost"');
  });
});

describe('playAgain', () => {
  it('gives more turns in the same round, which add up', () => {
    const cursor = trio();
    expect(nextTurn(playAgain(cursor))).toEqual({ id: 'high', round: 1 });
    expect(playAgain(playAgain(cursor), 2).again).toBe(3);
    expect(cursor).toEqual(trio());
  });

  it('gives nothing to who has left', () => {
    const left = leave(playAgain(trio()), 'high');
    expect(nextTurn(left)).toEqual({ id: 'mid', round: 1 });
  });

  it('refuses a number of turns that is none, and an empty list', () => {
    expect(() => playAgain(trio(), 0)).toThrow(RangeError);
    expect(() => playAgain(trio(), 1.5)).toThrow(RangeError);
    expect(() => playAgain(createCursor([]))).toThrow('Nobody plays');
  });
});

describe('nextTurn', () => {
  it('follows the list, then starts a new round', () => {
    let cursor = trio();
    const played = [];
    for (let turn = 0; turn < 7; turn++) {
      played.push(`${cursor.round}:${cursor.current}`);
      cursor = advance(cursor);
    }
    expect(played).toEqual([
      '1:high',
      '1:mid',
      '1:low',
      '2:high',
      '2:mid',
      '2:low',
      '3:high',
    ]);
  });

  it('skips those who have left, at the top of the list too', () => {
    expect(nextTurn(leave(trio(), 'mid'))).toEqual({ id: 'low', round: 1 });
    const last = { ...leave(trio(), 'high'), current: 'low' };
    expect(nextTurn(last)).toEqual({ id: 'mid', round: 2 });
  });

  it('gives a lone participant one turn per round', () => {
    const cursor = createCursor([{ id: 'a', initiative: 1 }]);
    expect(nextTurn(cursor)).toEqual({ id: 'a', round: 2 });
  });

  it('is null when all have left', () => {
    const cursor = leave(createCursor([{ id: 'a', initiative: 1 }]), 'a');
    expect(nextTurn(cursor)).toBeNull();
    expect(nextTurn(createCursor([]))).toBeNull();
  });

  it('refuses a pointer to nobody', () => {
    expect(() => nextTurn({ ...trio(), current: 'ghost' })).toThrow(
      '"ghost" does not take part',
    );
  });
});

describe('properties', () => {
  const participants = fc.uniqueArray(
    fc.record({
      id: fc.string(),
      initiative: fc.integer({ min: -5, max: 30 }),
    }),
    { selector: ({ id }) => id, minLength: 1, maxLength: 12 },
  );

  it('makes everyone play once a round, in order', async () => {
    await fc.assert(
      fc.property(
        participants,
        fc.integer({ min: 1, max: 4 }),
        (all, rounds) => {
          let cursor = createCursor(all);
          const expected = [...all]
            .sort((a, b) => b.initiative - a.initiative)
            .map(({ id }) => id);
          for (let round = 1; round <= rounds; round++) {
            for (const id of expected) {
              expect(cursor).toMatchObject({ current: id, round });
              cursor = advance(cursor);
            }
          }
        },
      ),
    );
  });

  it('joining one by one gives the same list as all at once', async () => {
    await fc.assert(
      fc.property(participants, (all) => {
        const joined = all.reduce(join, createCursor([]));
        expect(joined.order).toEqual(createCursor(all).order);
        expect(joined.current).toBe(all[0].id);
      }),
    );
  });
});
