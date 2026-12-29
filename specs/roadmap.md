# Roadmap

Ce qui reste à faire, dans l'ordre. Ce qui est fait est au [journal](journal.md).

## Lot 2 : publier

Les packages sur npm, après ceux de `fdw-kit`, et la documentation sur GitHub Pages.

Avant de publier, compléter la règle ESLint `local/linked-dependencies` (`tools/eslint`), qui ne signale aujourd'hui qu'une dépendance `@fdw-kit/*` manquante. Elle doit aussi signaler :

- une dépendance `@fdw-kit/*` déclarée mais plus importée ;
- une version déclarée qui ne correspond pas à celle du package lié.
