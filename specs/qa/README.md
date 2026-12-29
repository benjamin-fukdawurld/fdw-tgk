# Stratégie de test

| Niveau        | Où                                         | Ce qu'il prouve                                                                                       |
| ------------- | ------------------------------------------ | ----------------------------------------------------------------------------------------------------- |
| Unitaire      | `src/**/*.spec.ts` de chaque package       | Les règles du package, y compris ses chemins d'erreur                                                 |
| Outils        | `tools/**/*.test.mjs` (`npm run ci:test`)  | Les scripts du dépôt                                                                                  |
| Documentation | `npm run docs:check`, `npm run docs:links` | Les traductions, les exemples des tutoriels, les liens                                                |
| Navigateur    | `npm run docs:examples`                    | Chaque bouton « Exécuter » de la documentation affiche dans Chrome ce que l'exemple affiche dans Node |

Une règle se teste au plus bas niveau possible.

## La couverture

- Chaque package la mesure à chaque test (`coverage(import.meta.dirname)`, `tools/vitest/coverage.mjs`), sous `coverage/`.
- `npm run coverage` affiche le tableau, `npm run coverage:update` l'écrit dans le [plan de test](test-plan.md).
- Elle ne baisse jamais. Un plancher (`coverage(import.meta.dirname, { lines: 90 })`) fait échouer les tests en dessous ; il ne fait que monter.
- Cible d'un nouveau package : 90 % des lignes, 80 % des branches.

## Un défaut corrigé

Il laisse un test qui l'aurait vu.
