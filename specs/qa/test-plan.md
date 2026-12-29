# Plan de test des packages

Ce qui est vérifié, package par package, et ce qui manque. La stratégie : [README.md](README.md).

## Les packages

### `packages/turn`

- **Vérifié** : le tri et les égalités, l'enchaînement des tours et des rounds (aussi par propriétés), les arrivées et les départs, entre deux tours et pendant un tour, une phase interrompue sans `next()`, le refus d'une action et celui d'une phase, le tour annulé par une erreur ou un `AbortSignal`, chaque invariant violé dans chaque phase, les invariants de l'appelant, le journal rejoué, `turn.ended` (ses données, sa place, son émission par la boucle), les états refusés au départ, `removeBySource`.
- **Manques** : l'exécution dans un navigateur.

### `apps/docs`

- **Vérifié** : ce qu'affiche chaque exemple vivant des tutoriels (`src/examples/examples.spec.ts`).
- **Manques** : le bouton « Exécuter » dans un navigateur.

## La couverture relevée

Écrite par `npm run coverage`, puis `npm run coverage:update`. Un tiret : pas de code à couvrir.

<!-- coverage:start -->

| Package       |   Lines | Branches | Functions | Statements |
| ------------- | ------: | -------: | --------: | ---------: |
| apps/docs     | 100.0 % |  100.0 % |   100.0 % |    100.0 % |
| packages/turn | 100.0 % |  100.0 % |   100.0 % |    100.0 % |

<!-- coverage:end -->
