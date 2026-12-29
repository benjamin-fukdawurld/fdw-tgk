import type { Newcomer, Participant, TurnCursor, TurnRef } from './types.js';

/** Inserts after those of equal initiative; `order` is left untouched. */
function insert(
  order: readonly Participant[],
  { id, initiative }: Newcomer,
): Participant[] {
  // NaN cannot be sorted, and infinity is lost by JSON.
  if (!Number.isFinite(initiative)) {
    throw new RangeError(`Invalid initiative for "${id}": ${initiative}`);
  }
  if (order.some((other) => other.id === id)) {
    throw new Error(`"${id}" already takes part`);
  }
  const lower = order.findIndex((other) => other.initiative < initiative);
  const index = lower === -1 ? order.length : lower;
  const participant = { id, initiative, left: false };
  return [...order.slice(0, index), participant, ...order.slice(index)];
}

/**
 * Sorts the participants by descending initiative and gives the first one the
 * turn. Ties keep the order given.
 */
export function createCursor(participants: readonly Newcomer[]): TurnCursor {
  const order = participants.reduce<Participant[]>(insert, []);
  return { order, current: order[0]?.id ?? null, round: 1 };
}

/**
 * Adds a participant, after those of equal initiative. One who comes in above
 * the current participant plays from the next round on. When all had left, the
 * newcomer takes the turn.
 */
export function join(cursor: TurnCursor, newcomer: Newcomer): TurnCursor {
  return {
    ...cursor,
    order: insert(cursor.order, newcomer),
    current: cursor.current ?? newcomer.id,
  };
}

/**
 * Marks a participant as gone, for good; does nothing if they already are. The
 * pointer does not move, even if the turn is theirs: it does when it ends.
 */
export function leave(cursor: TurnCursor, id: string): TurnCursor {
  if (!cursor.order.some((participant) => participant.id === id)) {
    throw new Error(`"${id}" does not take part`);
  }
  return {
    ...cursor,
    order: cursor.order.map((participant) =>
      participant.id === id ? { ...participant, left: true } : participant,
    ),
  };
}

/** Who plays after the current turn; `null` when all have left. */
export function nextTurn({
  order,
  current,
  round,
}: TurnCursor): TurnRef | null {
  if (current === null) return null;
  const index = order.findIndex(({ id }) => id === current);
  if (index === -1) throw new Error(`"${current}" does not take part`);

  const present = ({ left }: Participant) => !left;
  const following = order.slice(index + 1).find(present);
  if (following) return { id: following.id, round };
  // Back to the top, the current participant included.
  const first = order.find(present);
  return first ? { id: first.id, round: round + 1 } : null;
}
