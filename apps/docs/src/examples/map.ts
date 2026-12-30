import {
  areaDistance,
  findPath,
  hasLineOfSight,
  isInside,
  parseGrid,
  reachableCells,
  tileAt,
  type Cell,
} from '@fdw-tgk/grid';

export default async function run(log: (line: string) => void) {
  const { grid, marks } = parseGrid(
    `
      ...#...
      .g.#.a.
      ...#...
      ...#...
      ...~...
    `,
    { '#': 'wall', '~': 'mud' },
  );
  const [guard] = marks['g'];
  const [archer] = marks['a'];

  // The rules of this game: walls stop everything, mud costs three steps.
  const isWall = (cell: Cell) =>
    !isInside(grid, cell) || tileAt(grid, cell) === 'wall';
  const cost = (_: Cell, to: Cell) => {
    if (isWall(to)) return null;
    return tileAt(grid, to) === 'mud' ? 3 : 1;
  };

  const from = { ...guard, size: 1 };
  const to = { ...archer, size: 1 };
  log(`Distance: ${areaDistance(from, to)}`);
  log(`In sight: ${hasLineOfSight(from, to, isWall)}`);

  const path = findPath(guard, archer, { grid, cost });
  const steps = path?.cells.map(({ x, y }) => `(${x},${y})`).join(' ');
  log(`Path: ${steps}, for ${path?.cost}`);

  const near = reachableCells(guard, { grid, cost, max: 5 });
  const passed = near.filter(({ cell }) => cell.x > 3);
  log(`Within 5: ${near.length} cells, ${passed.length} beyond the wall`);
}
