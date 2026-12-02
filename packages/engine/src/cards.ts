// Spanish 40-card deck, truco ranking and envido tanto.

export type Suit = 'swords' | 'clubs' | 'coins' | 'cups';
export type Rank = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 10 | 11 | 12;

export interface Card {
  suit: Suit;
  number: Rank;
}

export const SUITS: readonly Suit[] = ['swords', 'clubs', 'coins', 'cups'];
export const RANKS: readonly Rank[] = [1, 2, 3, 4, 5, 6, 7, 10, 11, 12];

/** 40 cards (no 8s or 9s). Without sotas, 36: the 10s are removed because they are worth little. */
export function createDeck(noSotas = false): Card[] {
  const ranks = noSotas ? RANKS.filter((n) => n !== 10) : RANKS;
  return SUITS.flatMap((suit) => ranks.map((number) => ({ suit: suit, number: number })));
}

export function sameCard(a: Card, b: Card): boolean {
  return a.suit === b.suit && a.number === b.number;
}

/** Card value for truco: higher wins. Cards with the same value tie. */
export function trucoValue(c: Card): number {
  if (c.number === 1 && c.suit === 'swords') return 14;
  if (c.number === 1 && c.suit === 'clubs') return 13;
  if (c.number === 7 && c.suit === 'swords') return 12;
  if (c.number === 7 && c.suit === 'coins') return 11;
  switch (c.number) {
    case 3: return 10;
    case 2: return 9;
    case 1: return 8; // false aces: coins and cups
    case 12: return 7;
    case 11: return 6;
    case 10: return 5;
    case 7: return 4; // clubs and cups
    case 6: return 3;
    case 5: return 2;
    case 4: return 1;
  }
}

/** Card value for envido: face cards are worth 0. */
export function envidoValue(c: Card): number {
  return c.number >= 10 ? 0 : c.number;
}

/** Tanto of a hand of cards (the 3 dealt). */
export function tanto(cards: readonly Card[]): number {
  let best = 0;
  for (const suit of SUITS) {
    const values = cards
      .filter((c) => c.suit === suit)
      .map(envidoValue)
      .sort((a, b) => b - a);
    if (values.length >= 2) {
      best = Math.max(best, 20 + values[0]! + values[1]!);
    }
  }
  if (best > 0) return best;
  return Math.max(0, ...cards.map(envidoValue));
}

/** Flor: all three cards of the same suit. */
export function hasFlor(cards: readonly Card[]): boolean {
  return cards.length === 3 && cards.every((c) => c.suit === cards[0]!.suit);
}

/** Flor tanto: 20 plus the three cards (face cards 0). null without flor. */
export function florTanto(cards: readonly Card[]): number | null {
  return hasFlor(cards) ? 20 + cards.reduce((s, c) => s + envidoValue(c), 0) : null;
}

const RANK_NAME: Record<Rank, string> = {
  1: '1', 2: '2', 3: '3', 4: '4', 5: '5', 6: '6', 7: '7',
  10: 'sota', 11: 'caballo', 12: 'rey',
};
const SUIT_NAME: Record<Suit, string> = {
  swords: 'espadas', clubs: 'bastos', coins: 'oros', cups: 'copas',
};

export function cardName(c: Card): string {
  return `${RANK_NAME[c.number]} de ${SUIT_NAME[c.suit]}`;
}
