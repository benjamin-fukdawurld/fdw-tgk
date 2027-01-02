import {
  Pipeline,
  defineOrders,
  type Invariant,
  type Journal,
  type Refusal,
  type RunOptions,
  type RunResult,
} from '@fdw-kit/pipeline';
import { nextTurn } from './cursor.js';
import { cursorInvariants } from './invariants.js';
import type { TurnEvents, TurnRef, TurnState } from './types.js';

const order = defineOrders(['turn']);

/** Whose turn the state is ready to play; throws if it is not ready. */
function playable<M extends TurnEvents>({
  turn,
  events,
}: TurnState<M>): TurnRef {
  const { current: id, round } = turn;
  if (id === null) throw new Error('No turn to play: everyone has left');
  if (!turn.order.some((participant) => participant.id === id)) {
    throw new Error(`No turn to play: "${id}" does not take part`);
  }
  if (events.length > 0) {
    throw new Error(
      'The state still holds events: emit them, then empty the list',
    );
  }
  return { id, round };
}

/**
 * The turn of one participant, in three phases, each one a pipeline on the
 * whole state of the game: not calling `next()` only cuts its own phase short.
 *
 * `M` is the table of events of the game, `C` its state, `R` the refusals the
 * phases may give; a phase that refuses refuses the whole turn.
 */
export class Turn<
  M extends TurnEvents,
  C extends TurnState<M>,
  R extends Refusal = never,
> {
  readonly start = new Pipeline<C, R>();
  /** Skipped when the participant has left. */
  readonly actions = new Pipeline<C, R>();
  readonly end = new Pipeline<C, R>();

  /** Removes what a source registered in the three phases; returns how many. */
  removeBySource(source: unknown): number {
    return (
      this.start.removeBySource(source) +
      this.actions.removeBySource(source) +
      this.end.removeBySource(source)
    );
  }

  /**
   * Plays the current turn, then moves on to the next participant and records
   * `turn.ended`, for the caller to emit.
   *
   * The whole turn is one transaction: a refusal, an error or an abort applies
   * nothing of it, not even the actions that had succeeded.
   */
  async run(state: C, options?: RunOptions<C>): Promise<RunResult<C, R>> {
    const { id, round } = playable(state);
    let refused: Journal = [];

    const turn = new Pipeline<C, R>();
    turn.use({
      label: 'End of turn',
      source: this,
      order: order.turn,
      middleware: async (ctx) => {
        const play = async (
          phase: Pipeline<C, R>,
          invariants?: Invariant<C>[],
        ) => {
          // The type of a result is only known once `R` is.
          const result = (await ctx.run(phase, (value) => value, {
            invariants,
          })) as RunResult<C, Refusal>;
          if (result.status === 'failure') {
            refused = result.journal;
            ctx.refuse(result.reason as R);
          }
        };

        const before = ctx.value.turn;
        await play(this.start);
        const { order: present } = ctx.value.turn;
        if (!present.find((participant) => participant.id === id)?.left) {
          await play(this.actions);
        }
        // Checked after the last middleware of the game: what follows is ours.
        await play(this.end, cursorInvariants(before));

        ctx.update((draft) => {
          const { turn: cursor, events } = draft as TurnState;
          const next = nextTurn(cursor);
          cursor.current = next?.id ?? null;
          cursor.round = next?.round ?? round;
          // One of the turns in a row is used, or they are all lost.
          const isAgain = next?.id === id && next.round === round;
          const { again = 0 } = cursor;
          if (isAgain && again > 1) cursor.again = again - 1;
          else delete cursor.again;
          events.push({ name: 'turn.ended', data: { id, round, next } });
        });
      },
    });

    const result = (await turn.run(state, options)) as RunResult<C, Refusal>;
    // Refusing undid the phase, and took its entries out of the journal.
    return (
      result.status === 'failure'
        ? { ...result, journal: [...result.journal, ...refused] }
        : result
    ) as RunResult<C, R>;
  }
}
