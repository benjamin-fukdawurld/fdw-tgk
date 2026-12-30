---
title: Les dés
description: La notation, les lancers et les lanceurs de @fdw-tgk/dice.
sidebar:
  order: 4
---

`@fdw-tgk/dice` lit `2d6+3`, le lance, et dit ce que chaque dé a donné. Ce qu'une règle en fait (avantage, relance, critique) reste à votre jeu.

```ts
import { randomRoller, rollDice } from '@fdw-tgk/dice';

const roller = randomRoller();
const { rolls, total } = rollDice('2d6+3', roller); // [4, 1], 8
```

## La notation

| Notation | Sens                                        |
| -------- | ------------------------------------------- |
| `2d6+3`  | Deux dés à six faces, plus 3                |
| `1d8-1`  | Un dé à huit faces, moins 1                 |
| `d20`    | Un dé à vingt faces ; `formatDice` : `1d20` |
| `3`      | Un montant fixe : aucun dé n'est lancé      |

`parseDice` donne un objet simple, `{ count, faces, modifier }`, et lève une erreur sur tout le reste, espaces compris. `rollDice` accepte les deux formes. Un montant fixe a un `count` et des `faces` à 0.

Des dés de plusieurs tailles sont plusieurs lancers : il faut savoir ce que chacun a donné.

## Le lanceur

Un `Roller` lance un dé : il reçoit le nombre de faces et rend un entier de 1 à ce nombre. Le jeu en crée un et le passe à ses règles, qui n'appellent jamais `Math.random` elles-mêmes.

- `randomRoller()` utilise `Math.random`. Pour un hasard à graine, lui donner son générateur : `randomRoller(seeded)`, où `seeded` rend un nombre dans [0, 1[.
- `loadedRoller([17, 4])` donne ces faces dans cet ordre, puis lève une erreur. Il est fait pour les tests.

`rollDice` lève une erreur si un lanceur donne une face impossible.

## Le total

C'est la somme des dés et du modificateur. `1d4-3` peut passer sous zéro : un minimum est une règle de votre jeu.

Les dés et les lancers sont des données simples : ils se gardent dans la valeur d'un pipeline et apparaissent dans son journal.
