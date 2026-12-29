---
title: Architecture
description: Les trois couches, et ce qui va où.
sidebar:
  order: 2
---

| Couche        | Dépôt                                                         | Rôle                                        |
| ------------- | ------------------------------------------------------------- | ------------------------------------------- |
| Règles        | [`fdw-dnd5`](https://github.com/benjamin-fukdawurld/fdw-dnd5) | Les règles de D&D 5e, par domaine           |
| Tour par tour | [`fdw-tgk`](https://github.com/benjamin-fukdawurld/fdw-tgk)   | Les tours et leurs phases, pour tout jeu    |
| Briques       | [`fdw-kit`](https://github.com/benjamin-fukdawurld/fdw-kit)   | Pipelines et événements, sans notion de jeu |

Les dépendances vont dans un seul sens, de haut en bas.

## Les principes

- **Tout est pipeline** : une attaque, un jet de sauvegarde, un soin.
- **Atomique** : une action est appliquée entièrement, ou pas du tout.
- **Explicable** : un journal dit ce qui a changé, et à cause de quoi.
- **Crash on fail** : récupérer une erreur est toujours explicite.
- **Asynchrone** : le jeu peut attendre une réaction ou une décision.
