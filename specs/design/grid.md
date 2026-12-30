# `@fdw-tgk/grid`

Statut : implémenté le 30 décembre 2026.

Une carte à cases carrées, pour tout jeu qui en a une : les distances, ce qu'une ligne traverse, le chemin le moins cher. Le package ne sait pas ce qu'est un mur : le jeu le lui dit par une fonction.

**Hors périmètre** : ce que coûte ou cache une case, les zones d'effet, la lumière, la hauteur (des règles, donc au jeu) ; les cartes à hexagones ; les murs entre deux cases ; l'affichage.

## L'API

```ts
interface Cell {
  x: number;
  y: number;
} // une case
interface Area extends Cell {
  size: number;
} // un carré de cases
interface Point {
  x: number;
  y: number;
} // un endroit, coins compris

type Metric = 'chebyshev' | 'manhattan' | 'alternating';
(cellKey, sameCell, areaCells);
function cellDistance(a: Cell, b: Cell, metric?: Metric): number;
function areaDistance(a: Area, b: Area, metric?: Metric): number;

interface Grid<T> {
  width;
  height;
  tiles: Record<string, T>;
}
function createGrid<T>(width: number, height: number): Grid<T>;
function parseGrid<T>(drawing: string, legend?): { grid; marks };
(isInside, tileAt, withTile);

type Blocks = (cell: Cell) => boolean;
interface Vantage {
  point: Point;
  cells: Cell[];
}
(cellsAround, vantagesOf);
function crossedCells(from: Point, to: Point): Cell[][];
function isLineClear(from: Vantage, to: Vantage, blocks: Blocks): boolean;
function hasLineOfSight(from: Area, to: Area, blocks: Blocks): boolean;

interface PathOptions {
  grid;
  cost: (from, to) => number | null;
  max?;
  diagonals?;
}
function findPath(from: Cell, to: Cell, options: PathOptions): Path | null;
function reachableCells(from: Cell, options: PathOptions): Reached[];
```

## Les décisions

- **Le contenu d'une case est au jeu** (`T`). Le package ne lit jamais une tuile : il demande `blocks` ou `cost`. Une porte qui s'ouvre ou un mur transparent n'ont donc pas de cas à part.
- **La carte est une donnée simple**, où seules les cases particulières sont écrites. Elle peut vivre dans la valeur d'un `pipeline`, et son journal reste court.
- **Une ligne va d'un point à un autre, pas d'une case à une autre.** Viser de coin à coin est ce que demandent beaucoup de règles ; viser de centre à centre reste possible.
- **Une ligne peut longer un mur ou toucher son coin**, mais pas se glisser entre deux murs qui se touchent par un coin. Elle avance de case ouverte en case ouverte, ce qui règle aussi ses deux bouts : d'où `cells`, dans `Vantage`.
- **Les coins sont trouvés exactement**, en multipliant au lieu de diviser. Avec une division, la vue dépendrait du sens de la ligne.
- **Le chemin le plus droit gagne à égalité de coût.** Quand une diagonale compte pour un pas, beaucoup de chemins se valent, et le premier trouvé zigzague.
- **Le prix d'un pas dépend des deux cases** : le jeu interdit ainsi une diagonale au coin d'un mur.
- **`parseGrid` lit un dessin**, pour les tests, les exemples et les petites cartes. Un caractère inconnu n'est pas une erreur mais une marque : c'est là que le jeu place ses créatures.
