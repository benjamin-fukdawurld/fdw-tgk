---
title: Les tours
description: Le curseur de tour, les phases, les invariants et les événements de @fdw-tgk/turn.
sidebar:
  order: 3
---

`@fdw-tgk/turn` dit à qui le tour, et fait passer ce tour par trois phases. Le jet d'initiative, le départage des égalités, le coût d'une action et la fin de partie restent à votre jeu.

Il s'appuie sur les [pipelines](https://github.com/benjamin-fukdawurld/fdw-kit/blob/main/apps/docs/src/content/docs/fr/guides/pipeline.md) et les [événements](https://github.com/benjamin-fukdawurld/fdw-kit/blob/main/apps/docs/src/content/docs/fr/guides/events.md) de `fdw-kit`.

## L'état du jeu

Il contient le curseur, les événements enregistrés, et ce dont le jeu a besoin :

```ts
import type { EventOf } from '@fdw-kit/events';
import { Turn, type TurnCursor, type TurnEvents } from '@fdw-tgk/turn';

type GameEvents = TurnEvents & { 'creature.died': { id: string } };

interface Game {
  turn: TurnCursor;
  events: EventOf<GameEvents>[];
  hp: Record<string, number>;
}

const turn = new Turn<GameEvents, Game>();
```

Un troisième paramètre de type liste les refus que les phases peuvent donner, comme pour un pipeline.

## Le curseur

`createCursor` trie les participants par initiative décroissante. À égalité, l'ordre donné est conservé : départagez-les avant.

```ts
const cursor = createCursor([
  { id: 'goblin', initiative: 8 },
  { id: 'knight', initiative: 15 },
]);
// cursor.current === 'knight', cursor.round === 1
```

Le curseur est une simple donnée. Ces fonctions en renvoient un nouveau, et s'utilisent entre deux tours comme dans un `update` :

| Fonction                           | Ce qu'elle fait                                                       |
| ---------------------------------- | --------------------------------------------------------------------- |
| `join(cursor, { id, initiative })` | Ajoute un participant, après ceux de même initiative                  |
| `leave(cursor, id)`                | Marque un participant comme parti                                     |
| `rejoin(cursor, id)`               | Fait revenir un participant parti, à la même place                    |
| `moveBefore(cursor, id, other)`    | Place un participant juste avant un autre, dont il prend l'initiative |
| `swap(cursor, a, b)`               | Échange la place et l'initiative de deux participants                 |
| `playAgain(cursor, times?)`        | Donne au participant dont c'est le tour d'autres tours, à la suite    |
| `nextTurn(cursor)`                 | Donne l'`id` et le `round` du tour suivant, ou `null`                 |

```ts
ctx.update((game) => {
  game.turn = leave(game.turn, 'goblin');
});
```

- Celui qui arrive, revient ou se déplace au-dessus du participant courant joue à partir du round suivant.
- `moveBefore` et `swap` lèvent une erreur pour le participant dont c'est le tour.
- Les tours donnés par `playAgain` se jouent dans le même round, avant tous les autres. Ils sont perdus si le participant part.
- Celui qui part reste dans `order`, avec `left: true`. Son identifiant ne peut plus passer par `join` : `rejoin` le fait revenir.
- Partir n'est pas être hors de combat : une créature inconsciente garde ses tours tant que votre jeu n'appelle pas `leave`.
- Quand tous sont partis, `current` vaut `null` à la fin du tour. Le prochain qui arrive, ou qui revient, prend la main.
- `join` lève une erreur pour un identifiant connu, les autres pour un inconnu.

## Les trois phases

`turn.start`, `turn.actions` et `turn.end` sont des pipelines sur l'état entier. On y pose des middlewares comme sur n'importe quel autre :

```ts
turn.end.use({
  source: 'poison',
  order: order.poison,
  middleware: async (ctx) => {
    ctx.update((game) => {
      game.hp.knight -= 1;
    });
    await ctx.next();
  },
});
```

- Ne pas appeler `next()` n'interrompt que **sa propre phase**. Un effet qui étourdit arrête les actions ; la fin du tour a quand même lieu.
- Un participant parti, avant son tour ou pendant `start`, saute `actions`. `start` et `end` ont toujours lieu, pour ce qui se compte en tours.
- `turn.removeBySource(source)` retire ce qu'une source a posé dans les trois phases.

Une action est un pipeline à part, lancé par `ctx.run` depuis un middleware de `actions`. Si elle est refusée, elle seule est annulée.

## Jouer un tour

`run` joue **un** tour, puis avance le curseur. La boucle est à vous :

```ts
while (state.turn.current !== null && !isOver(state)) {
  const { value } = await turn.run(state);
  state = { ...value, events: [] };
  await bus.emitAll(value.events);
}
```

`run` prend les mêmes options qu'un pipeline : `invariants` et `signal`. Il lève une erreur si `current` vaut `null`, ou si `events` n'est pas vide : émettez les événements, puis videz la liste.

## Le tour entier est une transaction

| Ce qui arrive                               | Ce qui est annulé |
| ------------------------------------------- | ----------------- |
| Une action lancée par `ctx.run` est refusée | Cette action      |
| Une phase refuse                            | Le tour entier    |
| Une erreur non récupérée, ou une annulation | Le tour entier    |

Quand le tour entier est annulé, les actions déjà réussies le sont aussi, et le curseur n'avance pas. Pour survivre à l'échec d'une action, entourez-la de `ctx.recover`.

Rien ne sort non plus avant la fin du tour. Une interface qui montre chaque action au fur et à mesure le fait depuis un middleware, en sachant que le tour peut encore être annulé.

## Ce qui est interdit

À la fin de la dernière phase, le tour échoue avec une `InvariantViolationError` si un middleware a :

- mis deux fois le même identifiant dans la liste ;
- retiré un participant ;
- laissé la liste mal triée ;
- changé `current` ou `round` : seul `run` le fait.

`join`, `leave`, `rejoin`, `moveBefore`, `swap` et `playAgain` respectent toujours ces règles.

## La fin du tour

`run` enregistre `turn.ended` après les événements du jeu :

```ts
bus.on('turn.ended', ({ id, round, next }) => {
  if (next && next.round > round) console.log(`Round ${next.round}`);
});
```

`next` vaut `null` quand tous sont partis. Il n'y a pas de `turn.started` : il ne pourrait être émis qu'une fois le tour fini. Posez un middleware sur `start`.

Lancez le tour suivant depuis la boucle, **pas depuis un listener** de `turn.ended` : chaque tour allongerait la chaîne d'événements, qui s'arrête à 50.
