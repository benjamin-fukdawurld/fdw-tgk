import { cellKey, type Cell } from './cells.js';

/**
 * A map of squares. `T` is what the game says of a square: a wall, mud… Plain
 * data, to be kept in the state of a game.
 */
export interface Grid<T> {
  width: number;
  height: number;
  /** By `cellKey`; a square of plain floor is not there. */
  tiles: Record<string, T>;
}

/** An empty map. */
export function createGrid<T>(width: number, height: number): Grid<T> {
  for (const size of [width, height]) {
    if (!Number.isInteger(size) || size < 1) {
      throw new Error(`Invalid size of a grid: ${size}`);
    }
  }
  return { width, height, tiles: {} };
}

export function isInside(
  { width, height }: Pick<Grid<unknown>, 'width' | 'height'>,
  { x, y }: Cell,
): boolean {
  return x >= 0 && y >= 0 && x < width && y < height;
}

/** What is on a cell; `undefined` for plain floor, and outside. */
export function tileAt<T>({ tiles }: Grid<T>, cell: Cell): T | undefined {
  const key = cellKey(cell);
  return Object.hasOwn(tiles, key) ? tiles[key] : undefined;
}

/** The map with another tile on a cell; `null` for plain floor. */
export function withTile<T>(
  grid: Grid<T>,
  cell: Cell,
  tile: T | null,
): Grid<T> {
  if (!isInside(grid, cell)) {
    throw new Error(`(${cellKey(cell)}) is outside the grid`);
  }
  const tiles = { ...grid.tiles };
  if (tile === null) delete tiles[cellKey(cell)];
  else tiles[cellKey(cell)] = tile;
  return { ...grid, tiles };
}

/**
 * Reads a map drawn with one character per square, one line per row. `.` is
 * plain floor and the `legend` gives the other tiles. Any other character is a
 * mark, on plain floor: `marks` says where, for the game to place something.
 * Blank lines and the spaces around a line are ignored.
 */
export function parseGrid<T>(
  drawing: string,
  legend: Readonly<Record<string, T>> = {},
): { grid: Grid<T>; marks: Record<string, Cell[]> } {
  const rows = drawing
    .split('\n')
    .map((row) => [...row.trim()])
    .filter(({ length }) => length > 0);
  const grid = createGrid<T>(rows[0]?.length ?? 0, rows.length);
  const marks: Record<string, Cell[]> = {};
  rows.forEach((row, y) => {
    if (row.length !== grid.width) {
      throw new Error(`Row ${y} has ${row.length} cells, not ${grid.width}`);
    }
    row.forEach((character, x) => {
      if (Object.hasOwn(legend, character)) {
        grid.tiles[cellKey({ x, y })] = legend[character];
      } else if (character !== '.') {
        (marks[character] ??= []).push({ x, y });
      }
    });
  });
  return { grid, marks };
}
