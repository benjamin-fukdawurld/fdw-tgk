# Roadmap

Ce qui reste à faire, dans l'ordre. Ce qui est fait est au [journal](journal.md).

## Lot 1 : `turn`

Le package `@fdw-tgk/turn`, selon son [design](design/turn.md) :

- le curseur de tour : la liste triée par initiative, et son pointeur ;
- le pipeline de tour et ses phases : début, actions, fin ;
- les transitions illégales, refusées par des invariants au commit ;
- son guide, son tutoriel avec un exemple vivant (le composant `Example` de `fdw-kit`), et la référence d'API (`starlight-typedoc`, comme dans `fdw-kit`).

À décider avant de commencer : la fin de tour notifie-t-elle par `@fdw-kit/events` ? Si oui, le lot 2 de `fdw-kit` passe d'abord.

## Lot 2 : publier

Les packages sur npm, après ceux de `fdw-kit`, et la documentation sur GitHub Pages.
