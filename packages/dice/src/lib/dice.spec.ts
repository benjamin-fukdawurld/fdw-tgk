import * as fc from 'fast-check';
import {
  formatDice,
  loadedRoller,
  parseDice,
  randomRoller,
  rollDice,
} from '../index.js';

const anyDice = fc.record({
  count: fc.integer({ min: 1, max: 20 }),
  faces: fc.integer({ min: 2, max: 100 }),
  modifier: fc.integer({ min: -50, max: 50 }),
});
const fixed = fc.record({
  count: fc.constant(0),
  faces: fc.constant(0),
  modifier: fc.integer({ min: -50, max: 50 }),
});

describe('the notation', () => {
  it.each([
    ['2d6+3', { count: 2, faces: 6, modifier: 3 }],
    ['1d8-1', { count: 1, faces: 8, modifier: -1 }],
    ['d20', { count: 1, faces: 20, modifier: 0 }],
    ['3D4', { count: 3, faces: 4, modifier: 0 }],
    ['1d6-0', { count: 1, faces: 6, modifier: 0 }],
    ['6', { count: 0, faces: 0, modifier: 6 }],
    ['-2', { count: 0, faces: 0, modifier: -2 }],
    ['-0', { count: 0, faces: 0, modifier: 0 }],
  ])('reads %s', (notation, dice) => {
    expect(parseDice(notation)).toEqual(dice);
  });

  it.each([
    '',
    '+6',
    '1.5',
    '2d',
    '2d6+',
    '2d6 + 3',
    '-1d6',
    '1.5d6',
    '2d8 1d4',
  ])('refuses "%s"', (notation) => {
    expect(() => parseDice(notation)).toThrow(`Invalid dice: "${notation}"`);
  });

  it('refuses no dice, and a die of one face', () => {
    expect(() => parseDice('0d6')).toThrow('Invalid number of dice: 0');
    expect(() => parseDice('1d1')).toThrow('Invalid number of faces: 1');
  });

  it('writes what it reads', async () => {
    expect(formatDice({ count: 1, faces: 20, modifier: 0 })).toBe('1d20');
    await fc.assert(
      fc.property(fc.oneof(anyDice, fixed), (dice) => {
        expect(parseDice(formatDice(dice))).toEqual(dice);
      }),
    );
  });
});

describe('rollDice', () => {
  it('throws each die, then adds the modifier', () => {
    expect(rollDice('2d6+3', loadedRoller([4, 1]))).toEqual({
      dice: { count: 2, faces: 6, modifier: 3 },
      rolls: [4, 1],
      total: 8,
    });
  });

  it('throws nothing for a fixed amount', () => {
    expect(rollDice('3', loadedRoller([]))).toEqual({
      dice: { count: 0, faces: 0, modifier: 3 },
      rolls: [],
      total: 3,
    });
    const none = { count: 0, faces: 6, modifier: 1 };
    expect(rollDice(none, loadedRoller([])).dice.faces).toBe(0);
    expect(() => rollDice({ ...none, count: -1 }, loadedRoller([]))).toThrow(
      'Invalid number of dice: -1',
    );
  });

  it('may give a negative total', () => {
    expect(rollDice('1d4-3', loadedRoller([1])).total).toBe(-2);
  });

  it('checks dice given as an object, and keeps a copy of them', () => {
    const roller = loadedRoller([1]);
    const dice = { count: 1, faces: 6, modifier: 0 };
    expect(rollDice(dice, roller).dice).not.toBe(dice);
    expect(() => rollDice({ ...dice, count: 1.5 }, roller)).toThrow(
      'Invalid number of dice: 1.5',
    );
    expect(() => rollDice({ ...dice, modifier: NaN }, roller)).toThrow(
      'Invalid modifier: NaN',
    );
  });

  it.each([0, 7, 2.5, NaN])('refuses a roller that gives %s', (roll) => {
    expect(() => rollDice('1d6', () => roll)).toThrow(
      `The roller gave ${roll} for a d6`,
    );
  });

  it('stays within the bounds of the dice', async () => {
    const twentyDraws = fc.array(
      fc.double({ min: 0, max: 1, maxExcluded: true, noNaN: true }),
      { minLength: 20, maxLength: 20 },
    );
    await fc.assert(
      fc.property(anyDice, twentyDraws, (dice, draws) => {
        const { count, faces, modifier } = dice;
        const { rolls, total } = rollDice(
          dice,
          randomRoller(() => draws.pop() as number),
        );
        expect(rolls).toHaveLength(count);
        expect(total).toBeGreaterThanOrEqual(count + modifier);
        expect(total).toBeLessThanOrEqual(count * faces + modifier);
      }),
    );
  });
});

describe('the rollers', () => {
  it('gives the first and the last face at both ends of the range', () => {
    expect(randomRoller(() => 0)(20)).toBe(1);
    expect(randomRoller(() => 1 - Number.EPSILON)(20)).toBe(20);
  });

  it('is random by default', () => {
    expect(rollDice('100d6', randomRoller()).rolls).toHaveLength(100);
  });

  it('runs out of loaded rolls, and leaves the list given as it is', () => {
    const rolls = [6];
    const roller = loadedRoller(rolls);
    expect(roller(6)).toBe(6);
    expect(() => roller(8)).toThrow('No roll left for a d8');
    expect(rolls).toEqual([6]);
  });
});
