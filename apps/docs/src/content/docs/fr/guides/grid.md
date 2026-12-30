---
title: Carte
description: Les cases, les distances, les lignes de vue et les chemins, avec @fdw-tgk/grid.
sidebar:
  order: 5
---

`@fdw-tgk/grid` est une carte à cases. Elle mesure, regarde et trouve son chemin ; ce qu'une case coûte ou cache revient à votre jeu.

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

## La carte

Une case est `{ x, y }` : sa colonne et sa ligne, à partir de 0. `grid.tiles` contient ce que votre jeu dit des cases qui ne sont pas du sol nu, sous la forme de son choix.

| Fonction                     | Rôle                                                                                        |
| ---------------------------- | ------------------------------------------------------------------------------------------- |
| `createGrid(width, height)`  | Une carte vide                                                                              |
| `parseGrid(drawing, legend)` | Lit un dessin : `.` est le sol, la légende donne les autres cases, le reste va dans `marks` |
| `tileAt(grid, cell)`         | Ce qui s'y trouve ; `undefined` pour le sol nu et hors de la carte                          |
| `withTile(grid, cell, tile)` | La carte avec une autre case ; `null` pour le sol nu                                        |
| `isInside(grid, cell)`       | Si la case est sur la carte                                                                 |

La carte est une donnée simple : elle peut vivre dans l'état de votre jeu, et être sauvegardée avec lui.

## Les distances

`cellDistance(a, b, metric)` compte les pas entre deux cases. La mesure dit ce que vaut une diagonale :

| Mesure                  | Une diagonale compte pour         |
| ----------------------- | --------------------------------- |
| `chebyshev`, par défaut | Un pas                            |
| `manhattan`             | Deux pas                          |
| `alternating`           | Un pas, puis deux, à tour de rôle |

Ce qui est plus grand qu'une case est une `Area` : `{ x, y, size }`, depuis son premier coin. `areaDistance` compte entre les cases les plus proches, et donne 0 quand les deux se recouvrent.

## Les lignes

Un point est un endroit de la carte, coins compris : la case (2, 3) va du point (2, 3) au point (3, 4).

- `hasLineOfSight(from, to, blocks)` : si une ligne relie deux zones, de coin à coin.
- `isLineClear(from, to, blocks)` : la même chose pour une seule ligne. `vantagesOf(area)` donne les coins d'une zone, et `cellsAround(point)` les cases d'un point.
- `crossedCells(from, to)` : les cases d'une ligne, dans l'ordre ; deux à la fois quand elle passe entre deux rangées.

`blocks` est votre fonction : si une case arrête une ligne. Elle doit aussi arrêter hors de la carte, sinon une ligne peut contourner un mur en suivant le bord.

Une ligne peut longer un mur et toucher son coin. Elle ne se glisse pas entre deux murs qui se touchent par un coin.

## Les chemins

- `findPath(from, to, options)` : le chemin le moins cher, et le plus droit à égalité ; `null` s'il n'y en a pas.
- `reachableCells(from, options)` : chaque case à portée de `max`, avec son coût, la plus proche d'abord.

`cost(from, to)` est le prix d'un pas vers une case voisine, plus grand que 0, ou `null` s'il est impossible. `diagonals: false` se limite aux quatre voisines les plus proches.
