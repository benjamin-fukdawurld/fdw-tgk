import { areaCells, type Area, type Cell } from './cells.js';

/**
 * A place on the map, between the cells or inside one: the cell (2, 3) goes
 * from the point (2, 3) to the point (3, 4), and its center is (2.5, 3.5).
 */
export interface Point {
  x: number;
  y: number;
}

/** The end of a line: a point, and the cells it is seen from. */
export interface Vantage {
  point: Point;
  cells: Cell[];
}

/**
 * Whether a cell stops a line. It is asked for cells outside the map too: they
 * should, or a line would run around a wall along the border.
 */
export type Blocks = (cell: Cell) => boolean;

/** The cells a point is in: one, two on an edge, four on a corner. */
export function cellsAround({ x, y }: Point): Cell[] {
  const along = (value: number) =>
    Number.isInteger(value) ? [value - 1, value] : [Math.floor(value)];
  return along(y).flatMap((row) =>
    along(x).map((column) => ({ x: column, y: row })),
  );
}

/** The corners of the cells on the border of an area. */
export function vantagesOf(area: Area): Vantage[] {
  const { x, y, size } = area;
  const corners = areaCells({ x, y, size: size + 1 }).filter(
    (corner) =>
      corner.x === x ||
      corner.y === y ||
      corner.x === x + size ||
      corner.y === y + size,
  );
  return corners.map((point) => ({
    point,
    cells: cellsAround(point).filter(
      (cell) =>
        cell.x >= x && cell.y >= y && cell.x < x + size && cell.y < y + size,
    ),
  }));
}

/**
 * The cells a straight line goes through, in order. A line that runs between
 * two rows of cells is in both: each item then has two cells.
 */
export function crossedCells(from: Point, to: Point): Cell[][] {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (dx === 0 && dy === 0) return [];
  if (dy === 0 && Number.isInteger(from.y)) {
    return span(from.x, to.x).map((x) => [
      { x, y: from.y - 1 },
      { x, y: from.y },
    ]);
  }
  if (dx === 0 && Number.isInteger(from.x)) {
    return span(from.y, to.y).map((y) => [
      { x: from.x - 1, y },
      { x: from.x, y },
    ]);
  }

  const start = (value: number, change: number) =>
    change < 0 ? Math.ceil(value) - 1 : Math.floor(value);
  let x = start(from.x, dx);
  let y = start(from.y, dy);
  const crossed = [[{ x, y }]];
  for (;;) {
    // How far the next column and the next row are.
    const toColumn = Math.abs((dx > 0 ? x + 1 : x) - from.x);
    const toRow = Math.abs((dy > 0 ? y + 1 : y) - from.y);
    if (toColumn >= Math.abs(dx) && toRow >= Math.abs(dy)) return crossed;
    // Multiplied rather than divided: a line through a corner is found exactly.
    const column = toColumn * Math.abs(dy);
    const row = toRow * Math.abs(dx);
    if (column <= row) x += Math.sign(dx);
    if (row <= column) y += Math.sign(dy);
    crossed.push([{ x, y }]);
  }
}

/** The whole cells between two values, in the direction of the line. */
function span(from: number, to: number): number[] {
  const first = Math.floor(Math.min(from, to));
  const last = Math.ceil(Math.max(from, to));
  const cells = Array.from({ length: last - first }, (_, i) => first + i);
  return from < to ? cells : cells.reverse();
}

/**
 * Whether a straight line meets no obstacle. It may run along a wall, or touch
 * its corner, but not slip between two walls that touch by a corner.
 */
export function isLineClear(
  from: Vantage,
  to: Vantage,
  blocks: Blocks,
): boolean {
  const joins = (a: Cell, b: Cell) =>
    Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) <= 1 &&
    (a.x === b.x ||
      a.y === b.y ||
      !blocks({ x: a.x, y: b.y }) ||
      !blocks({ x: b.x, y: a.y }));

  let reached = from.cells.filter((cell) => !blocks(cell));
  for (const next of [...crossedCells(from.point, to.point), to.cells]) {
    const open = next.filter((cell) => !blocks(cell));
    const entered = open.filter((cell) => reached.some((r) => joins(r, cell)));
    // From one side of the line to the other.
    reached = open.filter((cell) => entered.some((e) => joins(e, cell)));
    if (reached.length === 0) return false;
  }
  return true;
}

/** Whether something of an area is seen from another, corner to corner. */
export function hasLineOfSight(from: Area, to: Area, blocks: Blocks): boolean {
  const ends = vantagesOf(to);
  return vantagesOf(from).some((start) =>
    ends.some((end) => isLineClear(start, end, blocks)),
  );
}
