import * as fc from 'fast-check';
import {
  areaCells,
  areaDistance,
  cellDistance,
  cellKey,
  cellsAround,
  createGrid,
  crossedCells,
  findPath,
  hasLineOfSight,
  isInside,
  isLineClear,
  parseGrid,
  reachableCells,
  sameCell,
  tileAt,
  vantagesOf,
  withTile,
  type Blocks,
  type Cell,
  type PathOptions,
} from '../index.js';

const WALL = { '#': 'wall' };
/** A map of walls, and what stops a line on it. */
const draw = (drawing: string) => {
  const { grid, marks } = parseGrid(drawing, WALL);
  const blocks: Blocks = (cell) =>
    !isInside(grid, cell) || tileAt(grid, cell) === 'wall';
  return { grid, marks, blocks };
};
const cells = (...list: [number, number][]) => list.map(([x, y]) => ({ x, y }));
const area = (cell: Cell, size = 1) => ({ ...cell, size });
const smallCell = fc.record({
  x: fc.integer({ min: 0, max: 6 }),
  y: fc.integer({ min: 0, max: 6 }),
});

describe('cells', () => {
  it('counts a distance with each metric', () => {
    const far = { x: 5, y: 3 };
    const origin = { x: 0, y: 0 };
    expect(cellDistance(origin, far)).toBe(5);
    expect(cellDistance(far, origin, 'manhattan')).toBe(8);
    expect(cellDistance(origin, far, 'alternating')).toBe(6);
  });

  it('measures areas from their closest cells', () => {
    const big = { x: 2, y: 2, size: 3 };
    expect(areaDistance(big, { x: 0, y: 2, size: 1 })).toBe(2);
    expect(areaDistance({ x: 7, y: 6, size: 2 }, big)).toBe(3);
    expect(areaDistance(big, { x: 7, y: 6, size: 2 }, 'manhattan')).toBe(5);
    expect(areaDistance(big, { x: 4, y: 4, size: 1 })).toBe(0);
  });

  it('lists the cells of an area', () => {
    expect(areaCells({ x: 1, y: 2, size: 2 })).toEqual(
      cells([1, 2], [2, 2], [1, 3], [2, 3]),
    );
    expect(sameCell({ x: 1, y: 2 }, { x: 1, y: 2 })).toBe(true);
    expect(sameCell({ x: 1, y: 2 }, { x: 2, y: 2 })).toBe(false);
  });
});

describe('a grid', () => {
  it('reads a drawing: tiles, floor and marks', () => {
    const { grid, marks } = parseGrid(
      `
        .#a
        a.b
      `,
      WALL,
    );
    expect(grid).toEqual({ width: 3, height: 2, tiles: { '1,0': 'wall' } });
    expect(marks).toEqual({ a: cells([2, 0], [0, 1]), b: cells([2, 1]) });
    expect(parseGrid('.').grid).toEqual(createGrid(1, 1));
  });

  it('refuses a map without cells or with uneven rows', () => {
    expect(() => parseGrid('')).toThrow('Invalid size of a grid: 0');
    expect(() => parseGrid('..\n...')).toThrow('Row 1 has 3 cells, not 2');
    expect(() => createGrid(2, 1.5)).toThrow('Invalid size of a grid: 1.5');
  });

  it('changes a tile, without touching the first map', () => {
    const empty = createGrid<string>(2, 2);
    const cell = { x: 1, y: 1 };
    const walled = withTile(empty, cell, 'wall');
    expect(tileAt(walled, cell)).toBe('wall');
    expect(tileAt(empty, cell)).toBeUndefined();
    expect(withTile(walled, cell, null)).toEqual(empty);
    expect(() => withTile(empty, { x: 2, y: 0 }, 'wall')).toThrow(
      '(2,0) is outside the grid',
    );
    expect(isInside(empty, { x: 0, y: -1 })).toBe(false);
  });
});

describe('a line', () => {
  it('goes through one cell at a time', () => {
    expect(crossedCells({ x: 0.5, y: 0.5 }, { x: 2.5, y: 1.5 })).toEqual([
      ...[
        [0, 0],
        [1, 0],
        [1, 1],
        [2, 1],
      ].map(([x, y]) => [{ x, y }]),
    ]);
    // Exactly through the corners.
    expect(crossedCells({ x: 3, y: 0 }, { x: 0, y: 3 })).toEqual([
      ...[
        [2, 0],
        [1, 1],
        [0, 2],
      ].map(([x, y]) => [{ x, y }]),
    ]);
    expect(crossedCells({ x: 0.5, y: 2 }, { x: 0.5, y: 0 })).toEqual([
      ...[
        [0, 1],
        [0, 0],
      ].map(([x, y]) => [{ x, y }]),
    ]);
    expect(crossedCells({ x: 1, y: 1 }, { x: 1, y: 1 })).toEqual([]);
  });

  it('runs between two rows of cells', () => {
    expect(crossedCells({ x: 2, y: 1 }, { x: 0, y: 1 })).toEqual([
      cells([1, 0], [1, 1]),
      cells([0, 0], [0, 1]),
    ]);
    expect(crossedCells({ x: 1, y: 0 }, { x: 1, y: 1 })).toEqual([
      cells([0, 0], [1, 0]),
    ]);
  });

  it('has the same cells both ways', async () => {
    const names = (list: Cell[][]) => list.flat().map(cellKey).sort();
    await fc.assert(
      fc.property(smallCell, smallCell, (a, b) => {
        expect(names(crossedCells(a, b))).toEqual(names(crossedCells(b, a)));
      }),
    );
  });

  it('starts from the cells around a point', () => {
    expect(cellsAround({ x: 1.5, y: 1.5 })).toEqual(cells([1, 1]));
    expect(cellsAround({ x: 1, y: 0.5 })).toEqual(cells([0, 0], [1, 0]));
    expect(cellsAround({ x: 1, y: 1 })).toHaveLength(4);
    expect(vantagesOf({ x: 0, y: 0, size: 1 })).toHaveLength(4);
    // Not the one in the middle.
    expect(vantagesOf({ x: 0, y: 0, size: 2 })).toHaveLength(8);
  });

  const clear = (drawing: string, sizes: [number, number] = [1, 1]) => {
    const { marks, blocks } = draw(drawing);
    const from = area(marks['a'][0], sizes[0]);
    const to = area(marks['b'][0], sizes[1]);
    const seen = hasLineOfSight(from, to, blocks);
    expect(hasLineOfSight(to, from, blocks)).toBe(seen);
    return seen;
  };

  it('sees along a wall and around its corner', () => {
    expect(clear('a..b')).toBe(true);
    expect(clear('a.#b')).toBe(false);
    expect(clear('a#\n.b')).toBe(true);
    expect(clear('a#b\n...')).toBe(true);
    expect(clear('####\na..b\n####')).toBe(true);
  });

  it('does not slip between two walls that touch', () => {
    expect(clear('a#\n#b')).toBe(false);
    expect(clear('a.#.\n..#.\n##..\n...b')).toBe(false);
    // Along a row whose open side changes.
    const { blocks } = draw('.#\n#.');
    const ends = [
      { x: 0, y: 1 },
      { x: 2, y: 1 },
    ].map((point) => ({
      point,
      cells: cellsAround(point),
    }));
    expect(isLineClear(ends[0], ends[1], blocks)).toBe(false);
  });

  it('sees any part of a large area', () => {
    const wall = '.#...\na#b..\n.#...\n.....';
    expect(clear(wall)).toBe(false);
    expect(clear(wall, [1, 3])).toBe(true);
    expect(clear('a.#b.\n..#..\n..#..', [2, 2])).toBe(false);
  });

  it('gives the same answer both ways, whatever the walls', async () => {
    await fc.assert(
      fc.property(
        smallCell,
        smallCell,
        fc.array(smallCell, { maxLength: 25 }),
        (a, b, walls) => {
          const names = new Set(walls.map(cellKey));
          const blocks: Blocks = (cell) => names.has(cellKey(cell));
          expect(hasLineOfSight(area(a), area(b), blocks)).toBe(
            hasLineOfSight(area(b), area(a), blocks),
          );
        },
      ),
    );
  });
});

describe('a path', () => {
  const options = (
    drawing: string,
    more: Partial<PathOptions> = {},
  ): PathOptions & { marks: Record<string, Cell[]> } => {
    const { grid, marks, blocks } = draw(drawing);
    const cost = (_: Cell, to: Cell) => (blocks(to) ? null : 1);
    return { grid, marks, cost, ...more };
  };

  it('goes around a wall', () => {
    const map = options('a#b\n.#.\n...');
    const { a, b } = map.marks;
    expect(findPath(a[0], b[0], map)).toEqual({
      cells: cells([0, 1], [1, 2], [2, 1], [2, 0]),
      cost: 4,
    });
    expect(findPath(a[0], b[0], { ...map, diagonals: false })?.cost).toBe(6);
    expect(findPath(a[0], b[0], { ...map, max: 3 })).toBeNull();
    expect(findPath(a[0], a[0], map)).toEqual({ cells: [], cost: 0 });
  });

  it('goes straight among paths of the same cost', () => {
    const map = options('.....\na...b\n.....');
    const { a, b } = map.marks;
    expect(findPath(a[0], b[0], map)?.cells).toEqual(
      cells([1, 1], [2, 1], [3, 1], [4, 1]),
    );
  });

  it('avoids what costs more, and does not leave the map', () => {
    const map = options('a..b\n....', {
      cost: (_, { x, y }) => (x === 1 && y === 0 ? 5 : 1),
    });
    const { a, b } = map.marks;
    expect(findPath(a[0], b[0], map)).toEqual({
      cells: cells([1, 1], [2, 1], [3, 0]),
      cost: 3,
    });
    expect(findPath(a[0], { x: 9, y: 9 }, map)).toBeNull();
  });

  it('gives all that is within reach, the closest first', () => {
    const map = options('a.#.', { max: 5 });
    expect(reachableCells(map.marks['a'][0], map)).toEqual([
      { cell: { x: 0, y: 0 }, cost: 0 },
      { cell: { x: 1, y: 0 }, cost: 1 },
    ]);
  });

  it('refuses a step that costs nothing', () => {
    const map = options('a.', { cost: () => 0 });
    expect(() => reachableCells({ x: 0, y: 0 }, map)).toThrow(
      'Invalid cost of a step: 0',
    );
  });

  it('is never beaten by a plain search', async () => {
    const costs = fc.array(fc.integer({ min: 1, max: 5 }), {
      minLength: 25,
      maxLength: 25,
    });
    await fc.assert(
      fc.property(costs, (prices) => {
        const grid = createGrid(5, 5);
        const cost = (_: Cell, { x, y }: Cell) => prices[y * 5 + x];
        // Bellman-Ford, as slow as it is simple.
        const least = prices.map((_, index) => (index === 0 ? 0 : Infinity));
        for (let turn = 0; turn < 25; turn += 1) {
          for (const from of areaCells({ x: 0, y: 0, size: 5 })) {
            for (const to of areaCells({ x: 0, y: 0, size: 5 })) {
              if (cellDistance(from, to) !== 1) continue;
              const [a, b] = [from, to].map(({ x, y }) => y * 5 + x);
              least[b] = Math.min(least[b], least[a] + prices[b]);
            }
          }
        }
        const found = reachableCells({ x: 0, y: 0 }, { grid, cost });
        expect(found).toHaveLength(25);
        for (const { cell, cost: total } of found) {
          expect(total).toBe(least[cell.y * 5 + cell.x]);
          const path = findPath({ x: 0, y: 0 }, cell, { grid, cost });
          expect(path?.cost).toBe(total);
        }
      }),
      { numRuns: 20 },
    );
  });
});
