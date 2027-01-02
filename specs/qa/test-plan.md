# Plan de test des packages

Ce qui est vérifié, package par package, et ce qui manque. La stratégie : [README.md](README.md).

## Les packages

### `packages/turn`

- **Vérifié** : le tri et les égalités, l'enchaînement des tours et des rounds (aussi par propriétés), les arrivées, les départs, les retours, les changements et les échanges de place, les tours à la suite, entre deux tours et pendant un tour, une phase interrompue sans `next()`, le refus d'une action et celui d'une phase, le tour annulé par une erreur ou un `AbortSignal`, chaque invariant violé dans chaque phase, les invariants de l'appelant, le journal rejoué, `turn.ended` (ses données, sa place, son émission par la boucle), les états refusés au départ, `removeBySource`.

### `packages/dice`

- **Vérifié** : la notation, ses variantes, ses montants fixes et ses refus, l'aller-retour entre notation et objet (par propriétés), les bornes d'un lancer (par propriétés), le lanceur aléatoire aux deux bouts de sa plage, le lanceur truqué épuisé ou hors des faces, un lanceur qui rend une face impossible.
- **Manques** : la répartition statistique du lanceur aléatoire, laissée à `Math.random`.

### `packages/grid`

- **Vérifié** : les trois façons de compter une distance, entre cases et entre zones, la lecture d'un dessin et ses refus, le changement d'une case, les cases d'une ligne (dans une case, sur un bord, par un coin exact), la vue le long d'un mur, à son coin et entre deux murs qui se touchent, le chemin le moins cher, le plus droit à égalité, sans diagonale, limité ou impossible, un coût invalide.
- **Vérifié au hasard** : une ligne passe par les mêmes cases dans les deux sens, la vue est réciproque quels que soient les murs, aucun chemin n'est battu par une recherche naïve.
- **Manques** : aucun connu.

### `apps/docs`

- **Vérifié** : ce qu'affiche chaque exemple vivant des tutoriels (`src/examples/examples.spec.ts`).
- **Vérifié dans Chrome** : le bouton « Exécuter » de chaque exemple, en anglais et en français, donc les packages que les exemples utilisent (`npm run docs:examples`).
- **Manques** : les autres navigateurs.

### `tools/eslint`

- **Vérifié** : chaque forme d'import d'un package lié non déclaré ; un package lié déclaré mais importé nulle part, ou seulement par un spec, un commentaire ou une chaîne ; une version déclarée différente de celle du package lié, ou en plage ; les autres packages et les autres champs ignorés.
- **Manques** : un import fait seulement par une page `.mdx` ou `.astro`, que la règle ne lit pas.

## La couverture relevée

Écrite par `npm run coverage`, puis `npm run coverage:update`. Un tiret : pas de code à couvrir.

<!-- coverage:start -->

| Package       |   Lines | Branches | Functions | Statements |
| ------------- | ------: | -------: | --------: | ---------: |
| apps/docs     | 100.0 % |  100.0 % |   100.0 % |    100.0 % |
| packages/dice | 100.0 % |  100.0 % |   100.0 % |    100.0 % |
| packages/grid | 100.0 % |   99.1 % |   100.0 % |     99.4 % |
| packages/turn | 100.0 % |  100.0 % |   100.0 % |    100.0 % |

<!-- coverage:end -->
