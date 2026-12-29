import { EventBus, type EventOf } from '@fdw-kit/events';
import { defineOrders } from '@fdw-kit/pipeline';
import {
  Turn,
  createCursor,
  leave,
  type TurnCursor,
  type TurnEvents,
} from '@fdw-tgk/turn';

// The state of the game: the turn, the events, and what the game adds.
interface Duel {
  turn: TurnCursor;
  events: EventOf<TurnEvents>[];
  hp: Record<string, number>;
}

const order = defineOrders(['strike', 'poison']);

export default async function run(log: (line: string) => void) {
  const turn = new Turn<TurnEvents, Duel>();

  // The one whose turn it is hits the other.
  turn.actions.use({
    source: 'rules',
    order: order.strike,
    middleware: async (ctx) => {
      const { current } = ctx.value.turn;
      const target = current === 'knight' ? 'goblin' : 'knight';
      ctx.update((duel) => {
        duel.hp[target] -= 4;
        if (duel.hp[target] <= 0) duel.turn = leave(duel.turn, target);
      });
      await ctx.next();
    },
  });

  // The poison acts at the end of the turn of the knight.
  turn.end.use({
    source: 'poison',
    order: order.poison,
    middleware: async (ctx) => {
      if (ctx.value.turn.current === 'knight') {
        ctx.update((duel) => {
          duel.hp.knight -= 1;
        });
      }
      await ctx.next();
    },
  });

  const bus = new EventBus<TurnEvents>();
  bus.on('turn.ended', ({ id, round, next }) => {
    log(`Round ${round}, ${id} is done; next: ${next?.id}`);
  });

  let state: Duel = {
    turn: createCursor([
      { id: 'goblin', initiative: 8 },
      { id: 'knight', initiative: 15 },
    ]),
    events: [],
    hp: { knight: 12, goblin: 7 },
  };

  const standing = () => state.turn.order.filter(({ left }) => !left);
  while (standing().length > 1) {
    const { value } = await turn.run(state);
    // Commit first, emit next.
    state = { ...value, events: [] };
    log(`knight ${state.hp.knight}, goblin ${state.hp.goblin}`);
    await bus.emitAll(value.events);
  }
  log(`${standing()[0].id} wins`);
}
