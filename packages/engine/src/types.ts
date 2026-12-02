// Types and constants of a game. See docs/RULES.md.

import type { Card } from './cards.ts';

export type Team = 0 | 1;
export type EnvidoCall = 'envido' | 'realEnvido' | 'faltaEnvido';
export const ENVIDO_CALLS: readonly EnvidoCall[] = ['envido', 'realEnvido', 'faltaEnvido'];
export type FlorCall = 'flor' | 'contraflor' | 'contraflorAlResto';
export const FLOR_CALLS: readonly FlorCall[] = ['flor', 'contraflor', 'contraflorAlResto'];
/** 0: no truco, 1: truco, 2: retruco, 3: vale cuatro */
export type TrucoLevel = 0 | 1 | 2 | 3;

export type GamePoints = 18 | 24 | 30;
export const GAME_POINTS: readonly GamePoints[] = [18, 24, 30];

export interface Config {
  numPlayers: 2 | 4 | 6;
  /** Always malas and buenas: 9 and 9 (18), 12 and 12 (24) or 15 and 15 (30). */
  pointsToWin: GamePoints;
  /** Deck without sotas (36 cards). */
  noSotas?: boolean;
  /** Played with flor. */
  flor?: boolean;
  /**
   * Only with 6: a round hand and a pica-pica hand (three duels against the
   * opposite player) alternate while the leading team has between `from` and
   * `to` points (`to` excluded).
   */
  picaPica?: { from: number; to: number } | null;
  /**
   * 'buttons' (declared calls): calls are tapped on the phone and the app computes the points.
   * 'voice' (declared points): calls are made out loud; the app handles the cards and the points are recorded at the end of the hand.
   */
  callMode?: 'buttons' | 'voice';
}

/**
 * What is recorded at the end of a hand in voice mode, like on paper:
 * each team's points [team 0, team 1] for each game.
 */
export interface ScoreEntry {
  /** The hand (truco): won by a single team, 1 to 4. */
  truco: [number, number];
  envido: [number, number];
  flor: [number, number];
}

export const SCORE_ROWS = ['truco', 'envido', 'flor'] as const;

export interface Play {
  player: number;
  card: Card;
}

export interface Trick {
  plays: Play[];
  /** null while being played */
  result: Team | 'parda' | null;
}

export interface TrucoState {
  /** Accepted level (or 0 if not called or not accepted yet). */
  level: TrucoLevel;
  /** Team that accepted the last call: the only one that can raise. */
  canRaise: Team | null;
  /** Call waiting for an answer. */
  pending: { level: 1 | 2 | 3; team: Team; player: number } | null;
}

export interface EnvidoResult {
  accepted: boolean;
  winner: Team;
  points: number;
  /** Each player's tanto (only if accepted). */
  tantos: number[] | null;
}

export interface EnvidoState {
  chain: EnvidoCall[];
  /** Team and player of the last call, if it is waiting for an answer. */
  pending: { team: Team; player: number } | null;
  result: EnvidoResult | null;
}

export interface FlorResult {
  /** true if flores were compared (contraflor accepted). */
  accepted: boolean;
  winner: Team;
  points: number;
  /** Each player's flor tanto (null without flor), only if compared. */
  tantos: (number | null)[] | null;
}

export interface FlorState {
  chain: FlorCall[];
  pending: { team: Team; player: number } | null;
  result: FlorResult | null;
}

export type GameEvent =
  | { kind: 'card'; player: number; card: Card }
  | { kind: 'truco'; player: number; level: 1 | 2 | 3 }
  | { kind: 'envido'; player: number; call: EnvidoCall }
  | { kind: 'flor'; player: number; call: FlorCall }
  | { kind: 'florResolved'; result: FlorResult }
  | { kind: 'response'; player: number; accept: boolean; a: 'truco' | 'envido' | 'flor' }
  | { kind: 'fold'; player: number }
  | { kind: 'trick'; number: number; result: Team | 'parda' }
  | { kind: 'envidoResolved'; result: EnvidoResult }
  | { kind: 'handEnd'; winner: Team; points: number; reason: EndReason }
  | { kind: 'close'; player: number }
  | { kind: 'scored'; player: number; scoreEntry: ScoreEntry };

export type EndReason = 'tricks' | 'declined' | 'fold' | 'gameOver' | 'scored' | 'picaPica';

export interface Hand {
  number: number;
  dealer: number;
  /** The mano player: the one after the dealer. */
  lead: number;
  /** Cards dealt (for the tanto). */
  dealt: Card[][];
  /** Cards each player still holds. */
  inHand: Card[][];
  tricks: Trick[];
  turn: number;
  truco: TrucoState;
  envido: EnvidoState;
  flor: FlorState;
  end: { winner: Team; points: number; reason: EndReason } | null;
  /**
   * Declared points: the hand ended and the points still have to be recorded.
   * suggestedWinner: from the tricks, or the rival of whoever folded.
   */
  toScore: { reason: 'tricks' | 'fold' | 'close'; suggestedWinner: Team | null; player: number | null } | null;
  /** Voice mode: what was recorded (it can be corrected until the next hand). */
  scoreEntry: ScoreEntry | null;
  events: GameEvent[];
  /** Pica-pica hand: one duel per pair of opposite players. null in a round hand. */
  duels: Duel[] | null;
}

/** A pica-pica duel: a full one-on-one hand between two opposite seats. */
export interface Duel {
  /** [team 0 seat, team 1 seat]. In the duel they are players 0 and 1. */
  seats: [number, number];
  game: Game;
  /** Game score when the hand started. */
  startScore: [number, number];
}

/** Opposite players at a table of six, team 0 first. */
export const PICA_PAIRS: readonly [number, number][] = [
  [0, 3],
  [4, 1],
  [2, 5],
];

export interface Game {
  config: Config;
  names: string[];
  points: [number, number];
  winner: Team | null;
  hand: Hand;
  /** Random generator state. */
  rngState: number;
}

export type Action =
  | { kind: 'playCard'; player: number; card: Card }
  | { kind: 'callTruco'; player: number }
  | { kind: 'callEnvido'; player: number; call: EnvidoCall }
  | { kind: 'callFlor'; player: number; call: FlorCall }
  | { kind: 'respond'; player: number; accept: boolean }
  | { kind: 'fold'; player: number }
  | { kind: 'closeHand'; player: number }
  | { kind: 'recordScore'; player: number; scoreEntry: ScoreEntry }
  | { kind: 'nextHand' };

export type Result = { ok: true; game: Game } | { ok: false; error: string };
