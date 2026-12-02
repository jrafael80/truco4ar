import { describe, expect, it } from 'vitest';
import { type Card, type Rank, type Suit, createDeck, tanto, trucoValue } from './cartas.ts';

const c = (number: Rank, suit: Suit): Card => ({ number: number, suit: suit });

describe('fold', () => {
  it('tiene 40 cartas distintas', () => {
    const deck = createDeck();
    expect(deck).toHaveLength(40);
    expect(new Set(deck.map((x) => `${x.number}-${x.suit}`)).size).toBe(40);
  });

  it('sin sotas tiene 36 y ningún 10', () => {
    const deck = createDeck(true);
    expect(deck).toHaveLength(36);
    expect(deck.some((x) => x.number === 10)).toBe(false);
  });
});

describe('jerarquía del truco', () => {
  const order: Card[][] = [
    [c(1, 'swords')],
    [c(1, 'clubs')],
    [c(7, 'swords')],
    [c(7, 'coins')],
    [c(3, 'swords'), c(3, 'clubs'), c(3, 'coins'), c(3, 'cups')],
    [c(2, 'swords'), c(2, 'cups')],
    [c(1, 'coins'), c(1, 'cups')],
    [c(12, 'swords'), c(12, 'coins')],
    [c(11, 'clubs')],
    [c(10, 'cups')],
    [c(7, 'clubs'), c(7, 'cups')],
    [c(6, 'coins')],
    [c(5, 'swords')],
    [c(4, 'clubs'), c(4, 'cups')],
  ];

  it('respeta el orden de mayor a menor', () => {
    for (let i = 0; i < order.length - 1; i++) {
      expect(trucoValue(order[i]![0]!)).toBeGreaterThan(trucoValue(order[i + 1]![0]!));
    }
  });

  it('las cartas del mismo nivel empatan', () => {
    for (const level of order) {
      const values = new Set(level.map(trucoValue));
      expect(values.size).toBe(1);
    }
  });
});

describe('tanto', () => {
  it.each([
    [[c(7, 'swords'), c(6, 'swords'), c(1, 'coins')], 33],
    [[c(12, 'coins'), c(5, 'coins'), c(3, 'cups')], 25],
    [[c(12, 'clubs'), c(11, 'clubs'), c(10, 'clubs')], 20],
    [[c(7, 'coins'), c(4, 'cups'), c(12, 'swords')], 7],
    [[c(7, 'cups'), c(6, 'cups'), c(5, 'cups')], 33],
    [[c(12, 'coins'), c(11, 'cups'), c(10, 'swords')], 0],
    [[c(1, 'swords'), c(1, 'clubs'), c(2, 'clubs')], 23],
  ])('%j vale %i', (cards, expected) => {
    expect(tanto(cards)).toBe(expected);
  });
});
