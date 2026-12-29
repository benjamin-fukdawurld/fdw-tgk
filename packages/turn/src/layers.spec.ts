import { Pipeline, defineOrders } from '@fdw-kit/pipeline';

// The link to fdw-kit, until this package has code of its own to test.
describe('the layer below', () => {
  it('runs a pipeline of fdw-kit', async () => {
    const pipeline = new Pipeline<{ turn: number }>();
    pipeline.use({
      source: 'test',
      order: defineOrders(['turn']).turn,
      middleware: async (ctx) => {
        ctx.update((draft) => {
          draft.turn += 1;
        });
        await ctx.next();
      },
    });

    const { value } = await pipeline.run({ turn: 1 });
    expect(value).toEqual({ turn: 2 });
  });
});
