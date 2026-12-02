// Types and constants of a game. See docs/RULES.md.

import type { Card } from './cards.ts';

export type Team = 0 | 1;
export type EnvidoCall = 'envido' | 'realEnvido' | 'faltaEnvido';
export const ENVIDO_CALLS: readonly EnvidoCall[] = ['envido', 'realEnvido', 'faltaEnvido'];
export type FlorCall = 'flor' | 'contraflor' | 'contraflorAlResto';
export const FLOR_CALLS: readonly FlorCall[] = ['flor', 'contraflor', 'contraflorAlResto'];
/** 0: sin truco, 1: truco, 2: retruco, 3: vale cuatro */
export type TrucoLevel = 0 | 1 | 2 | 3;

export type GamePoints = 18 | 24 | 30;
export const GAME_POINTS: readonly GamePoints[] = [18, 24, 30];

export interface Config {
  numPlayers: 2 | 4 | 6;
  /** Siempre en malas y buenas: 9 y 9 (18), 12 y 12 (24) o 15 y 15 (30). */
  pointsToWin: GamePoints;
  /** Mazo sin sotas (36 cartas). */
  noSotas?: boolean;
  /** Se juega con flor. */
  flor?: boolean;
  /**
   * Solo con 6: se alterna una mano redonda y una de pica-pica (tres duelos
   * contra el de enfrente) mientras el que va ganando tiene entre `desde` y
   * `hasta` puntos (sin incluir `hasta`).
   */
  picaPica?: { from: number; to: number } | null;
  /**
   * 'sistema' (canto declarado): los cantos se tocan en el celular y el sistema calcula los puntos.
   * 'voz' (puntos declarados): se canta en voz alta; el sistema maneja las cartas y al final de la mano se anotan los puntos.
   */
  callMode?: 'buttons' | 'voice';
}

/**
 * Lo que se anota al final de una mano en el modo a viva voz, como en el papel:
 * los puntos de cada equipo [equipo 0, equipo 1] en cada juego.
 */
export interface ScoreEntry {
  /** La mano (truco): la gana un solo equipo, de 1 a 4. */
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
  /** null mientras se juega */
  result: Team | 'parda' | null;
}

export interface TrucoState {
  /** Nivel querido (o 0 si no se cantó o no se quiso todavía). */
  level: TrucoLevel;
  /** Equipo que quiso el último canto: es el único que puede subir. */
  canRaise: Team | null;
  /** Canto esperando respuesta. */
  pending: { level: 1 | 2 | 3; team: Team; player: number } | null;
}

export interface EnvidoResult {
  accepted: boolean;
  winner: Team;
  points: number;
  /** Tanto de cada jugador (solo si se quiso). */
  tantos: number[] | null;
}

export interface EnvidoState {
  chain: EnvidoCall[];
  /** Equipo y jugador del último canto, si está esperando respuesta. */
  pending: { team: Team; player: number } | null;
  result: EnvidoResult | null;
}

export interface FlorResult {
  /** true si se comparó (contraflor querida). */
  accepted: boolean;
  winner: Team;
  points: number;
  /** Tanto de flor de cada jugador (null si no tiene), solo si se comparó. */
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
  /** Jugador mano: el siguiente al que reparte. */
  lead: number;
  /** Cartas repartidas (para el tanto). */
  dealt: Card[][];
  /** Cartas que le quedan a cada jugador. */
  inHand: Card[][];
  tricks: Trick[];
  turn: number;
  truco: TrucoState;
  envido: EnvidoState;
  flor: FlorState;
  end: { winner: Team; points: number; reason: EndReason } | null;
  /**
   * Puntos declarados: la mano terminó y falta anotar los puntos.
   * ganadorSugerido: por las bazas, o el rival de quien se fue al mazo.
   */
  toScore: { reason: 'tricks' | 'fold' | 'close'; suggestedWinner: Team | null; player: number | null } | null;
  /** Modo a viva voz: lo anotado (se puede corregir hasta la mano siguiente). */
  scoreEntry: ScoreEntry | null;
  events: GameEvent[];
  /** Mano de pica-pica: un duelo por pareja de enfrentados. null en redondo. */
  duels: Duel[] | null;
}

/** Un duelo del pica-pica: un mano a mano completo entre dos asientos enfrentados. */
export interface Duel {
  /** [asiento del equipo 0, asiento del equipo 1]. En el duelo son los jugadores 0 y 1. */
  seats: [number, number];
  game: Game;
  /** Puntos de la partida al empezar la mano. */
  startScore: [number, number];
}

/** Enfrentados en la mesa de seis, con el del equipo 0 primero. */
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
  /** Estado del generador aleatorio. */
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
