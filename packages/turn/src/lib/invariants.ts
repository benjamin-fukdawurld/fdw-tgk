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
      const known = new Set(before.order.map(({ id }) => id));
      const kept = order.filter(({ id }) => known.has(id));
      return kept.length === before.order.length &&
        kept.every(
          ({ id, initiative }, index) =>
            id === before.order[index].id &&
            initiative === before.order[index].initiative,
        )
        ? null
        : 'a participant was removed, moved or given another initiative';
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
