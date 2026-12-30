# `@fdw-tgk/dice`

Statut : implémenté le 29 décembre 2026.

Les dés servent à tout jeu de règles (D&D 5e, Warhammer…), mais n'ont pas leur place parmi des briques sans notion de jeu : ils vont donc dans `fdw-tgk`, et non dans `fdw-dnd5` ni `fdw-kit`.

**Hors périmètre** : ce qu'une règle fait des dés (avantage, relance, dés explosifs, critique), les probabilités, un mélange de tailles dans une même notation. Pour `1d8` tranchant et `1d6` de feu, faire deux lancers : le détail de chacun compte.

## L'API

```ts
interface Dice {
  count: number;
  faces: number;
  modifier: number;
}

interface DiceRoll {
  dice: Dice;
  rolls: number[]; // chaque dé, dans l'ordre
  total: number; // la somme et le modificateur
}

type Roller = (faces: number) => number; // un dé : de 1 à faces

function parseDice(notation: string): Dice; // "2d6+3", "d20", "3"
function formatDice(dice: Dice): string;
function rollDice(dice: Dice | string, roller: Roller): DiceRoll;

function randomRoller(random?: () => number): Roller; // Math.random par défaut
function loadedRoller(rolls: readonly number[]): Roller; // tests et exemples
```

## Les décisions

- **Le package remplace le dépôt [`dice`](https://github.com/benjamin-fukdawurld/dice)** : il en reprend la notation, pas le code. `Dice` y est une classe, que `pipeline` refuse dans une valeur ; le générateur y est global et lu dans `process.env`, donc ni injectable ni utilisable dans un navigateur.
- **Ce qu'on injecte est un dé, pas un nombre entre 0 et 1.** Un test dit « le d20 donne 17 » au lieu de chercher le nombre qui le donne.
- **Le lanceur est toujours donné**, sans valeur par défaut dans `rollDice` : un hasard caché ne se teste pas. Le jeu en crée un seul et le passe.
- **`rollDice` vérifie chaque face** : un lanceur défectueux plante au lieu de fausser le jeu.
- **Le total peut être négatif** (`1d4-3`). Le ramener à 0 ou à 1 est une règle du jeu.
- **Un montant fixe se note comme des dés** (`3`), avec zéro dé et zéro face : ce qui attend des dés n'a pas de cas à part. `0d6` reste une erreur, sans doute une faute de frappe.
- **Synchrone** : le résultat d'un dé physique saisi par un joueur s'attend avant, dans un middleware.
