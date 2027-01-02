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
 * Marks a participant as gone, until `rejoin`; does nothing if they already are.
 * The pointer does not move, even if the turn is theirs: it does when it ends.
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

/**
 * Brings back a participant who had left, at the same place; does nothing if
 * they are there. Above the current participant, they play from the next round
 * on. When all had left, they take the turn.
 */
export function rejoin(cursor: TurnCursor, id: string): TurnCursor {
  if (!cursor.order.some((participant) => participant.id === id)) {
    throw new Error(`"${id}" does not take part`);
  }
  return {
    ...cursor,
    order: cursor.order.map((participant) =>
      participant.id === id ? { ...participant, left: false } : participant,
    ),
    current: cursor.current ?? id,
  };
}

/**
 * Moves a participant right before another one, whose initiative they take.
 * Before the current participant, they play from the next round on. The one
 * whose turn it is cannot move: the turns after it would be lost, or doubled.
 */
export function moveBefore(
  cursor: TurnCursor,
  id: string,
  other: string,
): TurnCursor {
  if (id === cursor.current) {
    throw new Error(`"${id}" cannot move during its own turn`);
  }
  const moved = cursor.order.find((participant) => participant.id === id);
  if (!moved) throw new Error(`"${id}" does not take part`);
  const rest = cursor.order.filter((participant) => participant !== moved);
  const index = rest.findIndex((participant) => participant.id === other);
  if (index === -1) throw new Error(`"${other}" does not take part`);
  const { initiative } = rest[index];
  return {
    ...cursor,
    order: [
      ...rest.slice(0, index),
      { ...moved, initiative },
      ...rest.slice(index),
    ],
  };
}

/**
 * Two participants exchange their places and their initiatives. Neither can be
 * the one whose turn it is: the turns after it would be lost, or doubled.
 */
export function swap(cursor: TurnCursor, a: string, b: string): TurnCursor {
  if (a === b) throw new Error(`"${a}" cannot take its own place`);
  const [one, two] = [a, b].map((id) => {
    if (id === cursor.current) {
      throw new Error(`"${id}" cannot move during its own turn`);
    }
    const found = cursor.order.find((participant) => participant.id === id);
    if (!found) throw new Error(`"${id}" does not take part`);
    return found;
  });
  return {
    ...cursor,
    order: cursor.order.map((participant) => {
      const { initiative } = participant;
      if (participant === one) return { ...two, initiative };
      return participant === two ? { ...one, initiative } : participant;
    }),
  };
}

/**
 * Gives the current participant more turns right after this one, in the same
 * round, before anyone else plays. They are lost if they leave.
 */
export function playAgain(cursor: TurnCursor, times = 1): TurnCursor {
  if (cursor.current === null) throw new Error('Nobody plays');
  if (!Number.isInteger(times) || times < 1) {
    throw new RangeError(`Invalid number of turns: ${times}`);
  }
  return { ...cursor, again: (cursor.again ?? 0) + times };
}

/** Who plays after the current turn; `null` when all have left. */
export function nextTurn({
  order,
  current,
  round,
  again = 0,
}: TurnCursor): TurnRef | null {
  if (current === null) return null;
  const index = order.findIndex(({ id }) => id === current);
  if (index === -1) throw new Error(`"${current}" does not take part`);

  const present = ({ left }: Participant) => !left;
  if (again > 0 && present(order[index])) return { id: current, round };
  const following = order.slice(index + 1).find(present);
  if (following) return { id: following.id, round };
  // Back to the top, the current participant included.
  const first = order.find(present);
  return first ? { id: first.id, round: round + 1 } : null;
}
