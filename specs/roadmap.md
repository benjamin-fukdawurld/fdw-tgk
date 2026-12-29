# Roadmap

Ce qui reste à faire, dans l'ordre. Ce qui est fait est au [journal](journal.md).

## Lot 2 : compléter la règle ESLint

`local/linked-dependencies` (`tools/eslint`) ne signale aujourd'hui qu'une dépendance `@fdw-kit/*` manquante. Elle doit aussi signaler :

- une dépendance `@fdw-kit/*` déclarée mais plus importée ;
- une version déclarée qui ne correspond pas à celle du package lié.

## Lot 3 : publier la documentation

La documentation sur GitHub Pages, en dernier : une fois tout le reste terminé.

## Déscopé pour l'instant

- La publication des packages sur npm. Les dépôts restent liés par leurs clones voisins.
