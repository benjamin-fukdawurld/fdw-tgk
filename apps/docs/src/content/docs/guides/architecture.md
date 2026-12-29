---
title: Architecture
description: The three layers, and what goes where.
sidebar:
  order: 2
---

| Layer            | Repository                                                    | Role                                             |
| ---------------- | ------------------------------------------------------------- | ------------------------------------------------ |
| Rules            | [`fdw-dnd5`](https://github.com/benjamin-fukdawurld/fdw-dnd5) | The rules of D&D 5e, by domain                   |
| Turn-based games | [`fdw-tgk`](https://github.com/benjamin-fukdawurld/fdw-tgk)   | Turns and their phases, for any game             |
| Building blocks  | [`fdw-kit`](https://github.com/benjamin-fukdawurld/fdw-kit)   | Pipelines and events, without any notion of game |

Dependencies go one way only, from top to bottom.

## Principles

- **Everything is a pipeline**: an attack, a saving throw, a heal.
- **Atomic**: an action is applied entirely, or not at all.
- **Explainable**: a journal says what changed, and because of what.
- **Crash on fail**: recovering from an error is always explicit.
- **Asynchronous**: the game can wait for a reaction or a decision.
