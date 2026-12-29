# `@fdw-tgk/turn`

Statut : à implémenter. Repris de `objective.md` (fdw-dnd5) le 29 décembre 2026.

- Un **curseur de tour** (liste triée par initiative et pointeur), plutôt qu'une machine à états.
- Un pipeline de tour avec ses phases : début, actions, fin.
- Les réactions sont des middlewares posés sur les pipelines concernés ; la gestion des tours ne s'en occupe pas.
- Les transitions illégales sont interdites par des invariants vérifiés au commit.
