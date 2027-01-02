# Journal de bord

Ce qui a été fait, la date la plus récente en haut. Ce qui reste : [roadmap.md](roadmap.md).

## 1er janvier 2027

- **`@fdw-tgk/turn` : jouer plusieurs tours de suite.** `playAgain` donne au participant en cours des tours de plus, dans le même round. Le besoin vient de `@fdw-dnd5/srd`, pour le sort Arrêt du temps.

## 30 décembre 2026

- **`@fdw-tgk/turn` : échanger deux places.** `swap` échange la place et l'initiative de deux participants. Le besoin vient de `@fdw-dnd5/combat`, pour le don Vigilant.
- **`@fdw-tgk/grid`** : une carte à cases, sans règle de jeu, selon le [design](design/grid.md). Les distances, les zones de plusieurs cases, les lignes et ce qui les coupe, le chemin le moins cher et les cases à portée, une carte lue depuis un dessin. Avec son guide et le tutoriel « Marcher sur une carte ». Le besoin vient de `@fdw-dnd5/space`.

## 29 décembre 2026

- **`@fdw-tgk/turn` : revenir et changer de place.** `rejoin` fait revenir un participant parti, `moveBefore` le place juste avant un autre, dont il prend l'initiative. Le besoin vient de `@fdw-dnd5/combat`, pour un mort ramené à la vie et une monture qui suit son cavalier. L'invariant du curseur n'interdit plus que de retirer un participant.
- **`@fdw-tgk/dice` accepte un montant fixe** : `3` se lit, s'écrit et se lance sans aucun dé. Le besoin vient de `@fdw-dnd5/equipment`, pour une arme sans dé.
- **Lot 3, la publication de la documentation** : [en ligne](https://benjamin-fukdawurld.github.io/fdw-tgk/). Le lot 3 est terminé ; chaque page du site publié répond et chaque exemple y affiche la même sortie que Node.
  - Sur `main`, la CI publie sur GitHub Pages la documentation qu'elle vient de vérifier (job `publish`). Un push n'interrompt plus une CI de `main` en cours.
  - `npm run docs:examples` clique sur chaque bouton « Exécuter » dans Chrome et compare avec la sortie de Node. Il pilote le Chrome de la machine (`playwright-core`), sans télécharger de navigateur.
- **Lot 2, la règle ESLint `local/linked-dependencies`** : elle lit aussi chaque `package.json`.
  - Une dépendance `@fdw-kit/*` déclarée mais plus importée par les sources (specs exclues) est signalée.
  - Une version déclarée qui n'est pas exactement celle du package lié l'est aussi, une plage comme `^0.0.1` comprise.
  - Nx relance ses tâches quand la version d'un package lié change (`tools/repo/linked-versions.mjs`, une entrée de `nx.json`) : son cache ne voit pas les dépôts voisins.
- La publication sur npm est déscopée pour l'instant. Seule la documentation sera publiée, sur GitHub Pages, une fois tout le reste terminé.
- **`@fdw-tgk/dice`** : la notation `2d6+3`, un lancer en données simples et un lanceur injecté, selon le [design](design/dice.md), avec son guide et le tutoriel « Lancer les dés ». Le besoin vient de `@fdw-dnd5/core`. Le package remplace [`dice`](https://github.com/benjamin-fukdawurld/dice), dont il reprend la notation sans le code : ses instances de classe sont refusées par `pipeline`, et son générateur global ne s'injecte pas.
- **Lot 1, `@fdw-tgk/turn`** : le curseur de tour, les trois phases, les invariants et l'événement `turn.ended`, selon le [design](design/turn.md). Le tour entier est une seule transaction, décision validée. Un écart avec le design d'origine : les invariants du curseur sont vérifiés à la fin de la dernière phase, avant l'avance, et non au commit.
- Une règle ESLint locale, `local/linked-dependencies` (`tools/eslint`), signale un package `@fdw-kit/*` importé par le code d'un package mais absent de son `package.json`. `@nx/dependency-checks` ne le peut pas : Nx ne voit pas les packages liés hors du dépôt.
- La documentation a son guide des tours, un tutoriel avec deux exemples vivants, testés, et la référence d'API générée (`starlight-typedoc`).
- Le dépôt est créé : l'espace de travail (Nx, TypeScript, ESLint, Prettier, Vitest), la couverture, le CI et la documentation Starlight.
- `@fdw-tgk/turn` commence par un squelette vide.
- Le [design](design/turn.md) de `turn` est complété, son API vérifiée par un prototype jetable. La fin de tour notifie par `@fdw-kit/events`.
