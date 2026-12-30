/** A square of a map, named by its column and its row, from 0. */
export interface Cell {
  x: number;
  y: number;
}

/** Several squares forming one: from a corner cell, `size` cells wide. */
export interface Area extends Cell {
  size: number;
}

/**
 * How a diagonal step counts: as any other (`chebyshev`), as two (`manhattan`),
 * or as one then two in turn (`alternating`).
 */
export type Metric = 'chebyshev' | 'manhattan' | 'alternating';

/** The name of a cell in a record. */
export function cellKey({ x, y }: Cell): string {
  return `${x},${y}`;
}

export function sameCell(a: Cell, b: Cell): boolean {
  return a.x === b.x && a.y === b.y;
}

/** The cells of an area, row by row. */
export function areaCells({ x, y, size }: Area): Cell[] {
  return Array.from({ length: size * size }, (_, index) => ({
    x: x + (index % size),
    y: y + Math.floor(index / size),
  }));
}

function count(dx: number, dy: number, metric: Metric): number {
  const long = Math.max(dx, dy);
  const short = Math.min(dx, dy);
  if (metric === 'manhattan') return long + short;
  return metric === 'chebyshev' ? long : long + Math.floor(short / 2);
}

/** How many steps separate two cells: 0 for the same one, 1 for neighbors. */
export function cellDistance(
  a: Cell,
  b: Cell,
  metric: Metric = 'chebyshev',
): number {
  return count(Math.abs(a.x - b.x), Math.abs(a.y - b.y), metric);
}

/** The distance between the closest cells of two areas; 0 if they overlap. */
export function areaDistance(
  a: Area,
  b: Area,
  metric: Metric = 'chebyshev',
): number {
  const gap = (from: number, size: number, to: number, other: number) =>
    Math.max(0, to - (from + size - 1), from - (to + other - 1));
  return count(
    gap(a.x, a.size, b.x, b.size),
    gap(a.y, a.size, b.y, b.size),
    metric,
  );
}
