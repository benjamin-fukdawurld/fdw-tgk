import type { EventOf } from '@fdw-kit/events';

/** Who takes part in the turns. */
export interface Participant {
  id: string;
  initiative: number;
  /** Gone, but kept in the list: no more actions, no more turns. */
  left: boolean;
}

/** Someone who comes in. Only these two fields are kept. */
export type Newcomer = Pick<Participant, 'id' | 'initiative'>;

/** Whose turn it is. Plain data, to be kept in the state of the game. */
export interface TurnCursor {
  /** By descending initiative. */
  order: Participant[];
  /** The id of the participant whose turn it is; `null` when all have left. */
  current: string | null;
  /** From 1; goes up when the turn comes back to the top of the list. */
  round: number;
  /** How many more turns the current participant plays first: `playAgain`. */
  again?: number;
}

/** One turn: who plays it, in which round. */
export interface TurnRef {
  id: string;
  round: number;
}

/** To be included in the table of events of the game. */
export type TurnEvents = {
  'turn.ended': TurnRef & {
    /** Who plays next; `null` when all have left. */
    next: TurnRef | null;
  };
};

/** What the state of a game must hold; `M` is its table of events. */
export interface TurnState<M extends TurnEvents = TurnEvents> {
  turn: TurnCursor;
  /** Recorded during the turn, emitted by the caller once it succeeded. */
  events: EventOf<M>[];
}
