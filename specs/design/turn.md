# `@fdw-tgk/turn`

Statut : implémenté (lot 1), décisions validées le 29 décembre 2026 ; complété le même jour par `rejoin` et `moveBefore`, puis le 30 décembre 2026 par `swap` et le 1er janvier 2027 par `playAgain`. Repris de `objective.md` (fdw-dnd5) le 29 décembre 2026.

- Un **curseur de tour** (liste triée par initiative et pointeur), plutôt qu'une machine à états.
- Un pipeline de tour avec ses phases : début, actions, fin.
- Les réactions sont des middlewares posés sur les pipelines concernés ; la gestion des tours ne s'en occupe pas.
- Les transitions illégales sont interdites par des invariants vérifiés après la dernière phase.
- La fin de tour est notifiée par `@fdw-kit/events`, après le commit.

**Hors périmètre** : le jet d'initiative et le départage des égalités (l'appelant donne la liste dans l'ordre voulu), ce que coûte une action, la fin de partie. Retarder son tour n'est pas prévu.

## L'API

```ts
interface Participant {
  id: string;
  initiative: number;
  left: boolean; // parti, mais gardé dans la liste
}

interface TurnCursor {
  order: Participant[]; // initiative décroissante
  current: string | null; // null : plus personne
  round: number; // à partir de 1
  again?: number; // tours de plus à la suite
}

// Fonctions pures, utilisables dans un `update` comme entre deux tours.
function createCursor(newcomers): TurnCursor; // { id, initiative }[]
function join(cursor, newcomer): TurnCursor;
function leave(cursor, id): TurnCursor;
function rejoin(cursor, id): TurnCursor;
function moveBefore(cursor, id, other): TurnCursor;
function swap(cursor, a, b): TurnCursor;
function playAgain(cursor, times = 1): TurnCursor;
function nextTurn(cursor): { id: string; round: number } | null;

type TurnEvents = {
  'turn.ended': {
    id: string;
    round: number;
    next: { id: string; round: number } | null;
  };
};

// Ce que l'état du jeu doit contenir ; M est la table d'événements du jeu.
interface TurnState<M extends TurnEvents> {
  turn: TurnCursor;
  events: EventOf<M>[];
}

class Turn<
  M extends TurnEvents,
  C extends TurnState<M>,
  R extends Refusal = never,
> {
  readonly start: Pipeline<C, R>;
  readonly actions: Pipeline<C, R>;
  readonly end: Pipeline<C, R>;
  removeBySource(source: unknown): number; // dans les trois phases
  run(state: C, options?: RunOptions<C>): Promise<RunResult<C, R>>;
}
```

La boucle de jeu reste à l'appelant :

```ts
while (state.turn.current !== null && !state.over) {
  const result = await turn.run(state);
  if (result.status === 'failure') break; // au jeu de décider
  state = { ...result.value, events: [] };
  await bus.emitAll(result.value.events);
}
```

## Le curseur

- Le pointeur est un **identifiant**, pas un indice : une arrivée ou un départ ne le décale pas.
- `createCursor` et `join` trient par initiative décroissante. À égalité, l'ordre donné fait foi, et un nouvel arrivant passe après les autres.
- Un participant qui arrive avec une initiative plus haute que celle du tour en cours joue au round suivant.
- `leave` **marque** le participant au lieu de le retirer. Il peut ainsi partir pendant son propre tour sans que la suite se perde, et les invariants comparent la liste d'avant et celle d'après.
- `rejoin` fait revenir un participant parti, à sa place et avec son initiative. Au-dessus du tour en cours, il joue au round suivant. S'il n'y avait plus personne, il prend la main.
- `moveBefore` place un participant juste avant un autre, dont il prend l'initiative : une monture suit ainsi son cavalier. Le participant dont c'est le tour ne peut pas bouger, car des tours seraient perdus ou doublés.
- `swap` échange la place et l'initiative de deux participants. Aucun des deux ne peut être celui dont c'est le tour, pour la même raison.
- `playAgain` donne des tours de plus au participant en cours, juste après celui-ci et dans le même round. Le compte est dans le curseur (`again`), donc sauvegardé avec lui ; il disparaît quand il est épuisé ou que le participant part.
- Le round augmente quand le pointeur repasse au début de la liste. Un participant seul enchaîne donc ses tours, un round chacun.
- Quand tout le monde est parti, `current` vaut `null` à la fin du tour et le round ne bouge plus. Le premier `join` qui suit prend la main.
- `join` avec un identifiant connu et `leave` avec un identifiant inconnu sont des erreurs, comme une initiative qui n'est pas un nombre fini. `leave` d'un participant déjà parti et `rejoin` d'un présent ne changent rien.

## Le tour

Un `run` joue **un** tour, celui de `current`, puis avance le curseur. Le tour enchaîne quatre étapes : `start`, `actions`, `end`, puis l'avance du curseur. Les trois premières lancent leur propre pipeline par `ctx.run`, dans la même transaction.

- **Un pipeline par phase**, et non trois plages d'ordre dans une seule chaîne : ne pas appeler `next()` n'interrompt que sa phase. Un effet qui étourdit supprime les actions sans supprimer la fin du tour ni l'avance.
- **Une action du jeu** (attaque, soin…) est un pipeline lancé par `ctx.run` depuis un middleware de `actions`. Son refus n'annule qu'elle, et le tour continue.
- **Un refus d'une phase** elle-même refuse le tour entier : rien n'est appliqué et le curseur n'avance pas. Le journal du refus garde ce qui avait été fait, y compris par la phase qui refuse.
- **Un participant parti** ne joue pas `actions`, qu'il soit parti avant son tour ou pendant `start`. `start` et `end` ont toujours lieu, pour les durées comptées sur son tour.
- `run` lève une erreur si `current` est `null`, ou si `events` n'est pas vide : rien ne dit si ces événements ont déjà été émis.

## Les invariants

Vérifiés à la fin de `end`, donc après le dernier middleware du jeu et avant l'avance du curseur, que `Turn` fait seul. Un invariant ne reçoit que la valeur à vérifier : `run` les construit donc à partir du curseur de départ. Ceux de l'appelant sont vérifiés au commit, sur le curseur avancé.

1. Les identifiants sont uniques.
2. Les participants de départ sont toujours là. Leur place et leur initiative peuvent changer, depuis `moveBefore` et `swap` ; l'invariant 3 garde la liste cohérente.
3. La liste est triée par initiative décroissante.
4. `current` et `round` sont toujours ceux du tour joué.

Un middleware qui déplace lui-même le pointeur ou le round fait donc échouer le tour avec une `InvariantViolationError`. Vérifier avant l'avance, et non au commit comme prévu d'abord, couvre aussi le pointeur déplacé sur celui qui jouait de toute façon ensuite, qu'on ne distinguerait plus après.

## Les événements

- Un seul événement, `turn.ended`. Il dit qui jouera ensuite ; un changement de round se lit en comparant `next.round` à `round`.
- Pas de `turn.started` : émis après le commit, il arriverait une fois le tour fini. Pour réagir au début d'un tour, un middleware se pose sur `start`.
- `Turn` ne connaît pas le bus. Il enregistre l'événement dans `events`, après ceux que le jeu a enregistrés pendant le tour, et l'appelant les émet, selon la règle de `events`. De `@fdw-kit/events`, le package n'utilise que des types.
- Le tour suivant se lance dans la boucle, **pas dans un listener** de `turn.ended` : chaque tour y prolongerait la chaîne, bloquée à 50 événements.

## Décisions validées (29 décembre 2026)

- **Le tour entier est une transaction.** Une erreur ou une annulation (`AbortSignal`) pendant les actions annule tout le tour, y compris les actions réussies. L'extérieur ne voit aucun événement avant la fin du tour : une interface qui doit montrer chaque action au fur et à mesure le fait depuis un middleware, sans garantie que le tour aboutisse. L'autre choix, un commit par action, demanderait de garder la phase en cours dans l'état et de l'avancer par des `run` séparés.
- **`left` n'est pas « hors de combat ».** Un personnage inconscient garde ses tours ; c'est au jeu de décider quand appeler `leave`.
- **La liste ne rétrécit jamais.** Un combat avec beaucoup d'invocations garde les participants partis.

## Tests d'acceptation (minimum)

1. Ordre : initiatives mélangées et égalités ; plusieurs rounds de suite.
2. Arrivée pendant un tour, avec une initiative plus haute, égale et plus basse que celle du tour en cours.
3. Départ : du participant courant (avant son tour, dans `start`, dans `actions`), d'un autre, du dernier.
4. Une phase interrompue sans `next()` n'empêche ni les suivantes ni l'avance.
5. Refus d'une action : le tour continue. Refus d'une phase : rien n'est appliqué, aucun événement.
6. Chaque invariant violé : rien n'est validé.
7. `turn.ended` : ses données, sa place après les événements du jeu, son absence après une erreur.
8. `join` et `leave` sur la valeur gelée que rend `run`, et dans un `update`.
9. `removeBySource` retire dans les trois phases.
10. Propriété (fast-check) : sans arrivée ni départ, chaque round fait jouer chacun une fois, dans l'ordre.
