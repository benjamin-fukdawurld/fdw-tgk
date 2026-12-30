---
title: Dice
description: The notation, the rolls and the rollers of @fdw-tgk/dice.
sidebar:
  order: 4
---

`@fdw-tgk/dice` reads `2d6+3`, throws it, and says what each die gave. What a rule makes of it (advantage, rerolls, criticals) stays with your game.

```ts
import { randomRoller, rollDice } from '@fdw-tgk/dice';

const roller = randomRoller();
const { rolls, total } = rollDice('2d6+3', roller); // [4, 1], 8
```

## The notation

| Notation | Meaning                                       |
| -------- | --------------------------------------------- |
| `2d6+3`  | Two dice of six faces, plus 3                 |
| `1d8-1`  | One die of eight faces, minus 1               |
| `d20`    | One die of twenty faces; `formatDice`: `1d20` |
| `3`      | A fixed amount: no die is thrown              |

`parseDice` gives a plain object, `{ count, faces, modifier }`, and throws on anything else, spaces included. `rollDice` takes either form. A fixed amount has a `count` and `faces` of 0.

Dice of several sizes are several rolls: you need to know what each one gave.

## The roller

A `Roller` throws one die: it takes the number of faces and returns an integer from 1 to that number. The game creates one and passes it to its rules, which never call `Math.random` themselves.

- `randomRoller()` uses `Math.random`. Give it your own generator to make it seeded: `randomRoller(seeded)`, where `seeded` returns a number in [0, 1).
- `loadedRoller([17, 4])` gives these faces in this order, then throws. It is made for tests.

`rollDice` throws if a roller gives an impossible face.

## The total

It is the sum of the rolls and of the modifier. `1d4-3` can go below zero: a minimum is a rule of your game.

Dice and rolls are plain data: they can be kept in the value of a pipeline, and show up in its journal.
