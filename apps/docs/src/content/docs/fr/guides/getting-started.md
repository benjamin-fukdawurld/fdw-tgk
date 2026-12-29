---
title: Démarrer
description: Cloner les dépôts côte à côte, construire, lancer les vérifications.
sidebar:
  order: 1
---

Les packages ne sont pas encore sur npm : ce dépôt prend ceux de `fdw-kit` dans les clones voisins. Avec Node 24 :

```sh
git clone https://github.com/benjamin-fukdawurld/fdw-kit.git
git clone https://github.com/benjamin-fukdawurld/fdw-tgk.git
cd fdw-tgk
npm run siblings
npm ci
npm run build
```

`npm run siblings` installe et construit les dépôts voisins. Le relancer après un changement dans l'un d'eux.

## Les commandes du quotidien

| Commande                  | Ce qu'elle fait                                       |
| ------------------------- | ----------------------------------------------------- |
| `npm test`                | Lance les tests unitaires                             |
| `npm run coverage`        | Lance les tests unitaires, puis affiche la couverture |
| `npm run coverage:update` | Écrit ce tableau dans `specs/qa/test-plan.md`         |
| `npm run docs`            | Sert cette documentation                              |
| `npm run ci`              | Lance tout ce que le CI vérifie                       |
