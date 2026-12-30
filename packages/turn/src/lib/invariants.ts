import type { Invariant } from '@fdw-kit/pipeline';
import type { TurnCursor } from './types.js';

/**
 * What the phases of a turn may not do to the cursor, `before` being the one
 * the turn started with.
 */
export function cursorInvariants(
  before: TurnCursor,
): Invariant<{ turn: TurnCursor }>[] {
  return [
    ({ turn: { order } }) =>
      new Set(order.map(({ id }) => id)).size === order.length
        ? null
        : 'a participant is in the turn order twice',

    ({ turn: { order } }) => {
      const ids = new Set(order.map(({ id }) => id));
      return before.order.every(({ id }) => ids.has(id))
        ? null
        : 'a participant was removed';
    },

    ({ turn: { order } }) =>
      order.every(
        ({ initiative }, index) =>
          index === 0 || order[index - 1].initiative >= initiative,
      )
        ? null
        : 'the turn order is not sorted by initiative',

    ({ turn: { current, round } }) =>
      current === before.current && round === before.round
        ? null
        : 'only the end of the turn may change the current participant or the round',
  ];
}
