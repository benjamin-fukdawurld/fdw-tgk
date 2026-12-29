import type { EventOf } from '@fdw-kit/events';
import { Pipeline, defineOrders } from '@fdw-kit/pipeline';
import {
  Turn,
  createCursor,
  join,
  type TurnCursor,
  type TurnEvents,
} from '@fdw-tgk/turn';

interface Camp {
  turn: TurnCursor;
  events: EventOf<TurnEvents>[];
  arrows: number;
}
type ShotRefusal = { code: 'shot.no-arrow' };

const order = defineOrders(['stun', 'act']);

export default async function run(log: (line: string) => void) {
  let state: Camp = {
    turn: createCursor([
      { id: 'archer', initiative: 12 },
      { id: 'guard', initiative: 6 },
    ]),
    events: [],
    arrows: 1,
  };

  // An action is a pipeline of its own.
  const shoot = new Pipeline<Camp, ShotRefusal>();
  shoot.use({
    source: 'rules',
    order: order.act,
    middleware: async (ctx) => {
      if (ctx.value.arrows === 0) ctx.refuse({ code: 'shot.no-arrow' });
      ctx.update((camp) => {
        camp.arrows -= 1;
      });
    },
  });

  const turn = new Turn<TurnEvents, Camp>();
  const play = async () => {
    const { value } = await turn.run(state);
    log(`${state.turn.current} played, ${value.arrows} arrow(s) left`);
    state = { ...value, events: [] };
  };

  // Two shots with one arrow: the second is refused, the turn goes on.
  turn.actions.use({
    source: 'archer',
    order: order.act,
    middleware: async (ctx) => {
      for (const shot of [1, 2]) {
        const { status } = await ctx.run(shoot, (camp) => camp);
        log(`Shot ${shot}: ${status}`);
      }
      await ctx.next();
    },
  });
  await play();
  turn.removeBySource('archer');

  // Stunned: no next(), so no actions. The turn still ends.
  turn.actions.use({
    source: 'stun',
    order: order.stun,
    middleware: async () => log('The guard is stunned'),
  });
  // A wolf comes in, above the guard: it waits for the next round.
  turn.end.use({
    source: 'ambush',
    order: order.act,
    middleware: async (ctx) => {
      ctx.update((camp) => {
        camp.turn = join(camp.turn, { id: 'wolf', initiative: 20 });
      });
      await ctx.next();
    },
  });
  await play();
  turn.removeBySource('stun');
  turn.removeBySource('ambush');
  log(`Round ${state.turn.round}: ${state.turn.current}`);

  // An error undoes the whole turn, the shot included.
  state = { ...state, arrows: 5 };
  turn.actions.use({
    source: 'trap',
    order: order.act,
    middleware: async (ctx) => {
      await ctx.run(shoot, (camp) => camp);
      throw new Error('the bow broke');
    },
  });
  await play().catch((error: Error) => log(`${error.cause}`));
  log(`Still ${state.turn.current}, ${state.arrows} arrows`);
}
