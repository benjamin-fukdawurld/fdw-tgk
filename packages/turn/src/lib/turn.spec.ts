import { EventBus, type EventOf } from '@fdw-kit/events';
import {
  InvariantViolationError,
  Pipeline,
  PipelineAbortError,
  PipelineError,
  defineOrders,
  replay,
  type Middleware,
} from '@fdw-kit/pipeline';
import * as fc from 'fast-check';
import {
  createCursor,
  join,
  leave,
  moveBefore,
  playAgain,
  rejoin,
} from './cursor.js';
import { Turn } from './turn.js';
import type { Newcomer, TurnCursor, TurnEvents } from './types.js';

type GameEvents = TurnEvents & { 'game.scored': { by: string } };
interface Game {
  turn: TurnCursor;
  events: EventOf<GameEvents>[];
  log: string[];
}
type GameRefusal = { code: 'game.paused' };
type Phase = 'start' | 'actions' | 'end';

const order = defineOrders(['first', 'second']);
const PHASES: Phase[] = ['start', 'actions', 'end'];

const game = (
  participants: Newcomer[] = [
    { id: 'a', initiative: 20 },
    { id: 'b', initiative: 10 },
    { id: 'c', initiative: 5 },
  ],
): Game => ({ turn: createCursor(participants), events: [], log: [] });

const write = (line: string): Middleware<Game, GameRefusal> => {
  return async (ctx) => {
    ctx.update((draft) => {
      draft.log.push(line);
    });
    await ctx.next();
  };
};

/** A turn whose phases write their name in the log. */
function setup() {
  const turn = new Turn<GameEvents, Game, GameRefusal>();
  const on = (
    phase: Phase,
    middleware: Middleware<Game, GameRefusal>,
    source: unknown = 'test',
  ) => turn[phase].use({ source, order: order.second, middleware });
  for (const phase of PHASES) {
    turn[phase].use({
      source: 'log',
      order: order.first,
      middleware: write(phase),
    });
  }
  const play = async (state: Game) => {
    const result = await turn.run(state);
    if (result.status === 'failure') throw new Error(result.reason.code);
    return result.value;
  };
  return { turn, on, play };
}

/** What the caller does between two turns. */
const emptied = (state: Game): Game => ({ ...state, events: [] });

describe('a turn', () => {
  it('runs its phases in order, then moves on', async () => {
    const { play } = setup();
    const input = game();
    const value = await play(input);
    expect(value.log).toEqual(PHASES);
    expect(value.turn).toEqual({ ...input.turn, current: 'b' });
    expect(input).toEqual(game());
  });

  it('works without any middleware', async () => {
    const result = await new Turn<GameEvents, Game>().run(game());
    // Always a success: this turn declares no refusal.
    expect(result.value.turn.current).toBe('b');
  });

  it.each(PHASES)(
    'goes on when %s is cut short, without next()',
    async (phase) => {
      const { turn, play } = setup();
      turn[phase].use({
        source: 'stun',
        order: order.first,
        middleware: async () => undefined,
      });
      turn[phase].use({
        source: 'test',
        order: order.second,
        middleware: write('never'),
      });
      const value = await play(game());
      expect(value.log).toEqual(PHASES);
      expect(value.turn.current).toBe('b');
    },
  );

  it('gives a journal that replays the whole turn', async () => {
    const { turn } = setup();
    const input = game();
    const result = await turn.run(input);
    if (result.status === 'failure') throw new Error(result.reason.code);
    const { value, journal } = result;
    expect(replay(input, journal)).toEqual(value);
    expect(journal.at(-1)).toMatchObject({
      label: 'End of turn',
      source: turn,
    });
  });

  it('refuses to start when everyone has left', async () => {
    const { turn } = setup();
    await expect(turn.run(game([]))).rejects.toThrow('everyone has left');
  });

  it('refuses to start on a pointer to nobody', async () => {
    const { turn } = setup();
    const state = game();
    state.turn.current = 'ghost';
    await expect(turn.run(state)).rejects.toThrow('"ghost" does not take part');
  });

  it('refuses to start while events are waiting', async () => {
    const { turn, play } = setup();
    const value = await play(game());
    await expect(turn.run(value)).rejects.toThrow('still holds events');
  });

  it('removes a source from the three phases', async () => {
    const { turn, on, play } = setup();
    for (const phase of PHASES) on(phase, write('buff'), 'buff');
    on('end', write('kept'));
    expect(turn.removeBySource('buff')).toBe(3);
    expect(turn.removeBySource('buff')).toBe(0);
    expect((await play(game())).log).toEqual([...PHASES, 'kept']);
  });
});

describe('turns in a row', () => {
  it.each([
    [1, ['1:a', '1:a', '1:b']],
    [2, ['1:a', '1:a', '1:a', '1:b']],
  ])('plays %i more before the next one', async (times, expected) => {
    const { on, play } = setup();
    const off = on('actions', async (ctx) => {
      ctx.update((draft) => {
        draft.turn = playAgain(draft.turn, times);
      });
    });
    let state = game();
    const played = [];
    for (let count = 0; count < expected.length; count++) {
      played.push(`${state.turn.round}:${state.turn.current}`);
      state = emptied(await play(state));
      off();
    }
    expect(played).toEqual(expected);
    expect(state.turn).not.toHaveProperty('again');
  });

  it('are lost when the participant leaves', async () => {
    const { on, play } = setup();
    on('actions', async (ctx) => {
      ctx.update((draft) => {
        draft.turn = leave(playAgain(draft.turn, 3), 'a');
      });
    });
    const { turn } = await play(game());
    expect(turn.current).toBe('b');
    expect(turn).not.toHaveProperty('again');
  });
});

describe('arrivals', () => {
  it.each([
    ['higher', 30, ['1:a', '1:b', '1:c', '2:new', '2:a']],
    ['equal', 20, ['1:a', '1:new', '1:b', '1:c', '2:a']],
    ['lower', 7, ['1:a', '1:b', '1:new', '1:c', '2:a']],
  ])('during a turn, with a %s initiative', async (_, initiative, expected) => {
    const { on, play } = setup();
    const off = on('actions', async (ctx) => {
      ctx.update((draft) => {
        draft.turn = join(draft.turn, { id: 'new', initiative });
      });
    });
    let state = game();
    const played = [];
    for (let count = 0; count < expected.length; count++) {
      played.push(`${state.turn.round}:${state.turn.current}`);
      state = emptied(await play(state));
      off();
    }
    expect(played).toEqual(expected);
  });

  it('between two turns, on the frozen value of a run', async () => {
    const { play } = setup();
    const value = await play(game());
    expect(Object.isFrozen(value.turn.order)).toBe(true);
    const turn = leave(join(value.turn, { id: 'new', initiative: 7 }), 'b');
    const next = await play({ ...value, events: [], turn });
    expect(next.turn.current).toBe('new');
  });
});

describe('departures', () => {
  const leaving =
    (...ids: string[]): Middleware<Game, GameRefusal> =>
    async (ctx) => {
      ctx.update((draft) => {
        for (const id of ids) draft.turn = leave(draft.turn, id);
      });
      await ctx.next();
    };

  it('before their turn: no actions, but a start and an end', async () => {
    const { play } = setup();
    const state = game();
    const value = await play({ ...state, turn: leave(state.turn, 'a') });
    expect(value.log).toEqual(['start', 'end']);
    expect(value.turn.current).toBe('b');
  });

  it('during start: no actions', async () => {
    const { on, play } = setup();
    on('start', leaving('a'));
    const value = await play(game());
    expect(value.log).toEqual(['start', 'end']);
    expect(value.turn.current).toBe('b');
  });

  it('during actions: the turn goes on', async () => {
    const { on, play } = setup();
    on('actions', leaving('a'));
    const value = await play(game());
    expect(value.log).toEqual(PHASES);
    expect(value.turn.current).toBe('b');
  });

  it('of someone else: their turn is skipped', async () => {
    const { on, play } = setup();
    on('actions', leaving('b'));
    expect((await play(game())).turn.current).toBe('c');
  });

  it('of everyone: nobody is next, and the round stays', async () => {
    const { on, play } = setup();
    on('actions', leaving('a', 'b', 'c'));
    const { turn, events } = await play(game());
    expect(turn).toMatchObject({ current: null, round: 1 });
    expect(events).toEqual([
      { name: 'turn.ended', data: { id: 'a', round: 1, next: null } },
    ]);
    // The first to join takes the turn.
    const joined = join(turn, { id: 'new', initiative: 1 });
    const value = await play({ turn: joined, events: [], log: [] });
    expect(value.turn).toMatchObject({ current: 'new', round: 2 });
  });
});

describe('one transaction', () => {
  it('goes on when an action is refused, without that action', async () => {
    const { on, play } = setup();
    const attack = new Pipeline<Game, { code: 'attack.out-of-range' }>();
    attack.use({
      source: 'attack',
      order: order.first,
      middleware: async (ctx) => {
        ctx.update((draft) => {
          draft.log.push('attack');
        });
        ctx.refuse({ code: 'attack.out-of-range' });
      },
    });
    const statuses: string[] = [];
    on('actions', async (ctx) => {
      statuses.push((await ctx.run(attack, (state) => state)).status);
    });
    const value = await play(game());
    expect(statuses).toEqual(['failure']);
    expect(value.log).toEqual(PHASES);
    expect(value.turn.current).toBe('b');
  });

  it.each(PHASES)('is refused as a whole by %s', async (phase) => {
    const { turn, on } = setup();
    on(phase, async (ctx) => ctx.refuse({ code: 'game.paused' }));
    const input = game();
    const result = await turn.run(input);
    expect(result).toMatchObject({
      status: 'failure',
      reason: { code: 'game.paused' },
    });
    expect(result).not.toHaveProperty('value');
    expect(input).toEqual(game());
    // The journal says what had been done, by the phase that refused too.
    const { log } = replay(input, result.journal);
    expect(log).toEqual(PHASES.slice(0, PHASES.indexOf(phase) + 1));
  });

  it('is undone by an error, with the actions that had succeeded', async () => {
    const { turn, on } = setup();
    on('end', async () => {
      throw new Error('broken');
    });
    const input = game();
    const error = await turn.run(input).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(PipelineError);
    expect(error).toMatchObject({
      cause: { message: 'broken' },
      source: { source: 'test' },
    });
    expect(input).toEqual(game());
  });

  it('is undone by an abort during the actions', async () => {
    const { turn, on } = setup();
    const controller = new AbortController();
    on('actions', async (ctx) => {
      expect(ctx.signal).toBe(controller.signal);
      controller.abort('window closed');
      await ctx.next();
    });
    const input = game();
    const run = turn.run(input, { signal: controller.signal });
    await expect(run).rejects.toThrow(PipelineAbortError);
    expect(input).toEqual(game());
  });
});

describe('the invariants', () => {
  it.each<[string, string, (turn: TurnCursor) => void]>([
    [
      'the same participant twice',
      'twice',
      ({ order }) => order.push({ ...order[2] }),
    ],
    ['a participant removed', 'removed', ({ order }) => order.splice(1, 1)],
    ['the one playing removed', 'removed', ({ order }) => order.splice(0, 1)],
    ['the list reversed', 'not sorted', ({ order }) => order.reverse()],
    [
      'an initiative out of order',
      'not sorted',
      ({ order }) => (order[1].initiative = 4),
    ],
    [
      'a newcomer in the wrong place',
      'not sorted',
      ({ order }) => order.push({ id: 'new', initiative: 9, left: false }),
    ],
    [
      'the pointer moved',
      'the current participant',
      (turn) => (turn.current = 'c'),
    ],
    [
      'the pointer moved to who is next anyway',
      'the current participant',
      (turn) => (turn.current = 'b'),
    ],
    ['the round changed', 'the round', (turn) => (turn.round = 2)],
  ])('refuse %s, in any phase', async (_, message, change) => {
    for (const phase of PHASES) {
      const { turn, on } = setup();
      on(phase, async (ctx) => {
        ctx.update((draft) => {
          change(draft.turn);
        });
      });
      const input = game();
      const error = await turn.run(input).catch((e: unknown) => e);
      expect(error).toBeInstanceOf(InvariantViolationError);
      expect((error as Error).message).toContain(message);
      expect(input).toEqual(game());
    }
  });

  it('accept a return and a move, in any phase', async () => {
    for (const phase of PHASES) {
      const { on, play } = setup();
      on(phase, async (ctx) => {
        ctx.update((draft) => {
          const back = rejoin(leave(draft.turn, 'b'), 'b');
          draft.turn = moveBefore(back, 'c', 'b');
        });
      });
      const value = await play(game());
      expect(value.turn).toMatchObject({ current: 'c', round: 1 });
      expect(value.turn.order.map(({ id }) => id)).toEqual(['a', 'c', 'b']);
    }
  });

  it('of the caller are checked on the final value', async () => {
    const { turn } = setup();
    const seen: (string | null)[] = [];
    const run = turn.run(game(), {
      invariants: [
        (state) => {
          seen.push(state.turn.current);
          return 'the game is frozen';
        },
      ],
    });
    await expect(run).rejects.toThrow('the game is frozen');
    expect(seen).toEqual(['b']);
  });
});

describe('turn.ended', () => {
  it('comes after the events of the game, whatever their phase', async () => {
    const { on, play } = setup();
    for (const phase of PHASES) {
      on(phase, async (ctx) => {
        ctx.update((draft) => {
          draft.events.push({ name: 'game.scored', data: { by: phase } });
        });
      });
    }
    expect((await play(game())).events).toEqual([
      { name: 'game.scored', data: { by: 'start' } },
      { name: 'game.scored', data: { by: 'actions' } },
      { name: 'game.scored', data: { by: 'end' } },
      {
        name: 'turn.ended',
        data: { id: 'a', round: 1, next: { id: 'b', round: 1 } },
      },
    ]);
  });

  it('is emitted by the loop of the game, turn after turn', async () => {
    const { play } = setup();
    const bus = new EventBus<GameEvents>();
    const seen: string[] = [];
    bus.on('turn.ended', ({ id, round, next }) => {
      seen.push(`${round}:${id} > ${next?.round}:${next?.id}`);
    });
    let state = game();
    while (state.turn.round < 3) {
      const { events, ...rest } = await play(state);
      state = { ...rest, events: [] };
      await bus.emitAll(events);
    }
    expect(seen).toEqual([
      '1:a > 1:b',
      '1:b > 1:c',
      '1:c > 2:a',
      '2:a > 2:b',
      '2:b > 2:c',
      '2:c > 3:a',
    ]);
  });
});

it('property: everyone plays once a round, in order', async () => {
  const participants = fc.uniqueArray(
    fc.record({ id: fc.string(), initiative: fc.integer({ min: 0, max: 5 }) }),
    { selector: ({ id }) => id, minLength: 1, maxLength: 6 },
  );
  await fc.assert(
    fc.property(participants, async (all) => {
      const { play } = setup();
      let state = game(all);
      const expected = state.turn.order.map(({ id }) => id);
      for (const round of [1, 2, 3]) {
        const played = [];
        while (state.turn.round === round) {
          played.push(state.turn.current);
          state = emptied(await play(state));
        }
        expect(played).toEqual(expected);
      }
    }),
  );
});
