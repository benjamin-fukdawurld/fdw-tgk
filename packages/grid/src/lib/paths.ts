import { cellKey, type Cell } from './cells.js';
import { isInside, type Grid } from './grid.js';

export interface PathOptions {
  /** The map to stay in. */
  grid: Pick<Grid<unknown>, 'width' | 'height'>;
  /** What a step to a neighbor costs, more than 0; `null` if impossible. */
  cost: (from: Cell, to: Cell) => number | null;
  /** The most that may be spent. */
  max?: number;
  /** `false` to only step to the four closest neighbors. */
  diagonals?: boolean;
}

/** A cell that can be reached, and the least it costs. */
export interface Reached {
  cell: Cell;
  cost: number;
}

/** The cells to step on, without the first one, and what they cost. */
export interface Path {
  cells: Cell[];
  cost: number;
}

interface Node extends Reached {
  /** The real length, to prefer a straight line among equals. */
  length: number;
  previous: Node | null;
}

const STEPS = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
  [1, 1],
  [-1, 1],
  [-1, -1],
  [1, -1],
];

const isCloser = (a: Node, b: Node) =>
  a.cost < b.cost || (a.cost === b.cost && a.length < b.length);

/** A binary heap: the closest node comes out first. */
class Queue {
  private readonly nodes: Node[] = [];

  push(node: Node): void {
    const { nodes } = this;
    let index = nodes.push(node) - 1;
    while (index > 0) {
      const parent = (index - 1) >> 1;
      if (!isCloser(node, nodes[parent])) break;
      nodes[index] = nodes[parent];
      index = parent;
    }
    nodes[index] = node;
  }

  pop(): Node | undefined {
    const { nodes } = this;
    const first = nodes[0];
    const last = nodes.pop();
    if (!last || nodes.length === 0) return first;
    let index = 0;
    for (;;) {
      let child = 2 * index + 1;
      if (child >= nodes.length) break;
      if (child + 1 < nodes.length && isCloser(nodes[child + 1], nodes[child]))
        child += 1;
      if (!isCloser(nodes[child], last)) break;
      nodes[index] = nodes[child];
      index = child;
    }
    nodes[index] = last;
    return first;
  }
}

/** Dijkstra's algorithm: the cells by increasing cost, each one once. */
function* explore(
  from: Cell,
  { grid, cost, max = Infinity, diagonals = true }: PathOptions,
): Generator<Node> {
  const steps = diagonals ? STEPS : STEPS.slice(0, 4);
  const best = new Map<string, Node>();
  const done = new Set<string>();
  const queue = new Queue();
  const start = { x: from.x, y: from.y };
  queue.push({ cell: start, cost: 0, length: 0, previous: null });
  for (let node = queue.pop(); node; node = queue.pop()) {
    const key = cellKey(node.cell);
    if (done.has(key)) continue;
    done.add(key);
    yield node;
    for (const [dx, dy] of steps) {
      const cell = { x: node.cell.x + dx, y: node.cell.y + dy };
      if (!isInside(grid, cell) || done.has(cellKey(cell))) continue;
      const price = cost(node.cell, cell);
      if (price === null) continue;
      if (!(price > 0)) throw new Error(`Invalid cost of a step: ${price}`);
      const next: Node = {
        cell,
        cost: node.cost + price,
        length: node.length + Math.hypot(dx, dy),
        previous: node,
      };
      const known = best.get(cellKey(cell));
      if (next.cost > max || (known && !isCloser(next, known))) continue;
      best.set(cellKey(cell), next);
      queue.push(next);
    }
  }
}

/** Every cell within reach, the closest first, the starting one included. */
export function reachableCells(from: Cell, options: PathOptions): Reached[] {
  return Array.from(explore(from, options), ({ cell, cost }) => ({
    cell,
    cost,
  }));
}

/** The cheapest path, the straightest among equals; `null` without any. */
export function findPath(
  from: Cell,
  to: Cell,
  options: PathOptions,
): Path | null {
  for (const node of explore(from, options)) {
    if (cellKey(node.cell) !== cellKey(to)) continue;
    const cells: Cell[] = [];
    for (let step = node; step.previous; step = step.previous) {
      cells.unshift(step.cell);
    }
    return { cells, cost: node.cost };
  }
  return null;
}
