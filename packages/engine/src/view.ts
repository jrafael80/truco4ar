// Lo que cada jugador puede ver y hacer. Nunca incluye las cartas de los demás.

import { type Card, tanto } from './cards.ts';
import {
  type Action,
  type Trick,
  type EnvidoCall,
  type FlorCall,
  type FlorState,
  type Team,
  type EnvidoState,
  type TrucoState,
  type GameEvent,
  type Hand,
  type Game,
} from './types.ts';
import {
  duelOf,
  teamOf,
  validate,
} from './game.ts';

export interface AvailableActions {
  playCard: boolean;
  /** Nivel que se cantaría (1 truco, 2 retruco, 3 vale cuatro) o null. */
  truco: 1 | 2 | 3 | null;
  envido: EnvidoCall[];
  flor: FlorCall[];
  respond: boolean;
  /** Se puede responder "quiero" (a la flor sola no: se contesta con contraflor o achicándose). */
  accept: boolean;
  fold: boolean;
  /** Modo a viva voz: dar por terminada la mano (no quiero, al mazo). */
  closeHand: boolean;
  /** Modo a viva voz: anotar (o corregir) los puntos de la mano. */
  recordScore: boolean;
  nextHand: boolean;
}

export interface View {
  /** Asiento del jugador, o null para la pantalla compartida. */
  me: number | null;
  config: Game['config'];
  players: { name: string; team: Team; cardsInHand: number }[];
  points: [number, number];
  winner: Team | null;
  hand: {
    number: number;
    dealer: number;
    lead: number;
    turn: number;
    tricks: Trick[];
    truco: TrucoState;
    envido: EnvidoState;
    flor: FlorState;
    end: Hand['end'];
    events: GameEvent[];
    toScore: Hand['toScore'];
    scoreEntry: Hand['scoreEntry'];
    /** Tanto de cada jugador: solo al terminar la mano en el modo a viva voz, para ayudar a anotar el envido. */
    tantos: number[] | null;
  };
  myCards: Card[];
  actions: AvailableActions;
  /**
   * Mano de pica-pica: la vista es la de mi duelo (jugadores 0 y 1 del duelo),
   * con los puntos de la partida. null en redondo.
   */
  pica: {
    /** Asientos de la mesa de mi duelo (o del primero, en la pantalla compartida). */
    seats: [number, number];
    /** Los tres duelos, vistos desde afuera. */
    duels: { seats: [number, number]; view: View }[];
    /** Terminaron todos los duelos. */
    finished: boolean;
    /** Lo que sumó cada equipo en esta mano entre todos los duelos. */
    handPoints: [number, number];
  } | null;
}

const NO_ACTIONS: AvailableActions = {
  playCard: false,
  truco: null,
  envido: [],
  flor: [],
  respond: false,
  accept: false,
  fold: false,
  closeHand: false,
  recordScore: false,
  nextHand: false,
};

export function availableActions(p: Game, player: number): AvailableActions {
  const isValid = (a: Action) => validate(p, a) === null;
  const m = p.hand;
  const first = m.inHand[player]?.[0];
  const trucoLevel = (m.truco.pending ? m.truco.pending.level : m.truco.level) + 1;
  return {
    playCard: first !== undefined && isValid({ kind: 'playCard', player: player, card: first }),
    truco: trucoLevel <= 3 && isValid({ kind: 'callTruco', player: player }) ? (trucoLevel as 1 | 2 | 3) : null,
    envido: (['envido', 'realEnvido', 'faltaEnvido'] as const).filter((call) =>
      isValid({ kind: 'callEnvido', player: player, call: call }),
    ),
    flor: (['flor', 'contraflor', 'contraflorAlResto'] as const).filter((call) =>
      isValid({ kind: 'callFlor', player: player, call: call }),
    ),
    respond: isValid({ kind: 'respond', player: player, accept: false }),
    accept: isValid({ kind: 'respond', player: player, accept: true }),
    fold: isValid({ kind: 'fold', player: player }),
    closeHand: isValid({ kind: 'closeHand', player: player }),
    recordScore:
      p.config.callMode === 'voice' &&
      p.hand.toScore !== null &&
      isValid({ kind: 'recordScore', player: player, scoreEntry: { truco: [1, 0], envido: [0, 0], flor: [0, 0] } }),
    nextHand: isValid({ kind: 'nextHand' }),
  };
}

export function viewFor(p: Game, player: number | null): View {
  const m = p.hand;
  if (m.duels) return picaView(p, player);
  return structuredClone<View>({
    me: player,
    config: p.config,
    players: p.names.map((name, i) => ({
      name: name,
      team: teamOf(i),
      cardsInHand: m.inHand[i]!.length,
    })),
    points: p.points,
    winner: p.winner,
    hand: {
      number: m.number,
      dealer: m.dealer,
      lead: m.lead,
      turn: m.turn,
      tricks: m.tricks,
      truco: m.truco,
      envido: m.envido,
      flor: m.flor,
      end: m.end,
      events: m.events,
      toScore: m.toScore,
      scoreEntry: m.scoreEntry,
      tantos: m.toScore ? m.dealt.map(tanto) : null,
    },
    myCards: player === null ? [] : m.inHand[player]!,
    actions: player === null ? NO_ACTIONS : availableActions(p, player),
    pica: null,
  });
}

function picaView(p: Game, player: number | null): View {
  const m = p.hand;
  const duels = m.duels!;
  const mine = player === null ? null : duelOf(m, player);
  const duel = mine?.duel ?? duels[0]!;
  const v = viewFor(duel.game, mine ? mine.local : null);
  const startScore = duel.startScore;
  v.config = structuredClone(p.config);
  v.points = [p.points[0], p.points[1]];
  v.winner = p.winner;
  if (mine) v.actions.nextHand = validate(p, { kind: 'nextHand' }) === null;
  v.pica = {
    seats: duel.seats,
    duels: duels.map((d) => ({ seats: d.seats, view: viewFor(d.game, null) })),
    finished: m.end !== null,
    handPoints: [p.points[0] - startScore[0], p.points[1] - startScore[1]],
  };
  return v;
}
