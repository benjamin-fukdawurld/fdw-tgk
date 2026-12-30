---
title: Map
description: Squares, distances, lines of sight and paths, with @fdw-tgk/grid.
sidebar:
  order: 5
---

`@fdw-tgk/grid` is a map of squares. It measures, looks and finds its way; what a square costs or hides is up to your game.

```ts
import { findPath, parseGrid, tileAt } from '@fdw-tgk/grid';

const { grid, marks } = parseGrid(
  `
    a.#.
    ..#.
    ...b
  `,
  { '#': 'wall' },
);
const cost = (from, to) => (tileAt(grid, to) === 'wall' ? null : 1);
findPath(marks['a'][0], marks['b'][0], { grid, cost }); // { cells, cost: 3 }
```

## The map

A cell is `{ x, y }`: its column and its row, from 0. `grid.tiles` holds what your game says of the cells that are not plain floor, in any form.

| Function                     | Role                                                                                |
| ---------------------------- | ----------------------------------------------------------------------------------- |
| `createGrid(width, height)`  | An empty map                                                                        |
| `parseGrid(drawing, legend)` | Reads a drawing: `.` is floor, the legend gives the tiles, the rest goes to `marks` |
| `tileAt(grid, cell)`         | What is there; `undefined` for plain floor, and outside                             |
| `withTile(grid, cell, tile)` | The map with another tile; `null` for plain floor                                   |
| `isInside(grid, cell)`       | Whether the cell is on the map                                                      |

The map is plain data: it can be kept in the state of your game, and saved with it.

## Distances

`cellDistance(a, b, metric)` counts the steps between two cells. The metric says what a diagonal is worth:

| Metric                   | A diagonal counts as        |
| ------------------------ | --------------------------- |
| `chebyshev`, the default | One step                    |
| `manhattan`              | Two steps                   |
| `alternating`            | One step, then two, in turn |

Something larger than a cell is an `Area`: `{ x, y, size }`, from its first corner. `areaDistance` counts from the closest cells, and gives 0 when the two overlap.

## Lines

A point is a place on the map, corners included: the cell (2, 3) goes from the point (2, 3) to the point (3, 4).

- `hasLineOfSight(from, to, blocks)`: whether a line joins two areas, from corner to corner.
- `isLineClear(from, to, blocks)`: the same for one line. `vantagesOf(area)` gives the corners of an area, and `cellsAround(point)` the cells of a point.
- `crossedCells(from, to)`: the cells of a line, in order; two at a time when it runs between two rows.

`blocks` is your function: whether a cell stops a line. Make it stop outside of the map too, or a line may run around a wall along the border.

A line may run along a wall and touch its corner. It does not slip between two walls that touch by a corner.

## Paths

- `findPath(from, to, options)`: the cheapest path, and the straightest among equals; `null` if there is none.
- `reachableCells(from, options)`: every cell within `max`, with its cost, the closest first.

`cost(from, to)` is the price of a step to a neighbor, more than 0, or `null` when it is not possible. `diagonals: false` keeps to the four closest neighbors.
