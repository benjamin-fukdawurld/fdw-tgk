---
title: Turns
description: The turn cursor, the phases, the invariants and the events of @fdw-tgk/turn.
sidebar:
  order: 3
---

`@fdw-tgk/turn` says whose turn it is, and runs that turn through three phases. Rolling initiative, breaking ties, the cost of an action and the end of the game stay with your game.

It builds on the [pipelines](https://github.com/benjamin-fukdawurld/fdw-kit/blob/main/apps/docs/src/content/docs/guides/pipeline.md) and the [events](https://github.com/benjamin-fukdawurld/fdw-kit/blob/main/apps/docs/src/content/docs/guides/events.md) of `fdw-kit`.

## The state of the game

It holds the cursor, the recorded events, and whatever the game needs:

```ts
import type { EventOf } from '@fdw-kit/events';
import { Turn, type TurnCursor, type TurnEvents } from '@fdw-tgk/turn';

type GameEvents = TurnEvents & { 'creature.died': { id: string } };

interface Game {
  turn: TurnCursor;
  events: EventOf<GameEvents>[];
  hp: Record<string, number>;
}

const turn = new Turn<GameEvents, Game>();
```

A third type parameter lists the refusals the phases may give, as for a pipeline.

## The cursor

`createCursor` sorts the participants by descending initiative. Equal initiatives keep the order given: break the ties before.

```ts
const cursor = createCursor([
  { id: 'goblin', initiative: 8 },
  { id: 'knight', initiative: 15 },
]);
// cursor.current === 'knight', cursor.round === 1
```

The cursor is plain data. These functions return a new one, and work between two turns as well as in an `update`:

| Function                           | What it does                                                             |
| ---------------------------------- | ------------------------------------------------------------------------ |
| `join(cursor, { id, initiative })` | Adds a participant, after those of equal initiative                      |
| `leave(cursor, id)`                | Marks a participant as gone                                              |
| `rejoin(cursor, id)`               | Brings back a participant who had left, at the same place                |
| `moveBefore(cursor, id, other)`    | Moves a participant right before another one, whose initiative they take |
| `swap(cursor, a, b)`               | Exchanges the places and the initiatives of two participants             |
| `playAgain(cursor, times?)`        | Gives the current participant more turns right after this one            |
| `nextTurn(cursor)`                 | Gives the `id` and `round` of the next turn, or `null`                   |

```ts
ctx.update((game) => {
  game.turn = leave(game.turn, 'goblin');
});
```

- A participant who comes in, comes back or moves above the current one plays from the next round on.
- `moveBefore` and `swap` throw for the participant whose turn it is.
- The turns given by `playAgain` are played in the same round, before everyone else. They are lost if the participant leaves.
- Someone who leaves stays in `order`, with `left: true`. Their id cannot join again: bring them back with `rejoin`.
- Leaving is not being out of action: an unconscious creature keeps its turns until your game calls `leave`.
- Once all have left, `current` is `null` at the end of the turn. The next to join, or to come back, takes the turn.
- `join` throws on a known id, the others on an unknown one.

## The three phases

`turn.start`, `turn.actions` and `turn.end` are pipelines on the whole state. Register middlewares on them as on any other:

```ts
turn.end.use({
  source: 'poison',
  order: order.poison,
  middleware: async (ctx) => {
    ctx.update((game) => {
      game.hp.knight -= 1;
    });
    await ctx.next();
  },
});
```

- Not calling `next()` only cuts **its own phase** short. An effect that stuns stops the actions; the end of the turn still takes place.
- A participant who has left, before their turn or during `start`, skips `actions`. `start` and `end` always run, for what is counted in turns.
- `turn.removeBySource(source)` removes what a source registered in the three phases.

An action is a pipeline of its own, run by `ctx.run` from a middleware of `actions`. If it is refused, only that action is undone.

## Running a turn

`run` plays **one** turn, then moves the cursor. The loop is yours:

```ts
while (state.turn.current !== null && !isOver(state)) {
  const { value } = await turn.run(state);
  state = { ...value, events: [] };
  await bus.emitAll(value.events);
}
```

`run` takes the same options as a pipeline: `invariants` and `signal`. It throws if `current` is `null`, or if `events` is not empty: emit the events, then empty the list.

## The whole turn is one transaction

| What happens                        | What is undone |
| ----------------------------------- | -------------- |
| An action run by `ctx.run` refuses  | That action    |
| A phase refuses                     | The whole turn |
| An error not recovered, or an abort | The whole turn |

When the whole turn is undone, so are the actions that had succeeded, and the cursor does not move. To survive the failure of one action, wrap it in `ctx.recover`.

Nothing leaves before the end of the turn either. An interface that shows each action as it happens does so from a middleware, knowing that the turn may still be undone.

## What is forbidden

At the end of the last phase, the turn fails with an `InvariantViolationError` if a middleware has:

- put the same id in the list twice;
- removed a participant;
- left the list unsorted;
- changed `current` or `round`: only `run` does.

`join`, `leave`, `rejoin`, `moveBefore`, `swap` and `playAgain` always respect these rules.

## The end of the turn

`run` records `turn.ended` after the events of the game:

```ts
bus.on('turn.ended', ({ id, round, next }) => {
  if (next && next.round > round) console.log(`Round ${next.round}`);
});
```

`next` is `null` when all have left. There is no `turn.started`: it could only be emitted once the turn is over. Use a middleware on `start`.

Start the next turn from the loop, **not from a listener** of `turn.ended`: each turn would lengthen the chain of events, which stops at 50.
