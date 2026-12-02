// Game state and how actions change it. See docs/RULES.md.

import { shuffle } from './random.ts';
import { type Card, createDeck, sameCard, tanto, florTanto, hasFlor, trucoValue } from './cards.ts';
import { type Action, type Config, type Duel, ENVIDO_CALLS, type EndReason, type EnvidoCall, type EnvidoResult, FLOR_CALLS, type FlorCall, type FlorResult, type Game, type Hand, PICA_PAIRS, type Result, type ScoreEntry, type Team, type Trick } from './types.ts';

// ---------------------------------------------------------------- helpers

export function teamOf(player: number): Team {
  return (player % 2) as Team;
}

function other(e: Team): Team {
  return (1 - e) as Team;
}

function playerCount(p: Game): number {
  return p.config.numPlayers;
}

function currentTrick(m: Hand): Trick {
  return m.tricks[m.tricks.length - 1]!;
}

/** Players in playing order, starting with mano. */
function orderFromLead(p: Game): number[] {
  const n = playerCount(p);
  return Array.from({ length: n }, (_, i) => (p.hand.lead + i) % n);
}

function playedInFirstTrick(m: Hand, player: number): boolean {
  return m.tricks[0]!.plays.some((j) => j.player === player);
}

function handValue(m: Hand): number {
  return m.truco.level === 0 ? 1 : m.truco.level + 1;
}

// ---------------------------------------------------------------- creation

export function createGame(config: Config, names: string[], seed: number): Game {
  if (names.length !== config.numPlayers) {
    throw new Error(`Se esperaban ${config.numPlayers} jugadores y hay ${names.length}`);
  }
  const p: Game = {
    config,
    names: [...names],
    points: [0, 0],
    winner: null,
    rngState: seed >>> 0,
    // set in deal()
    hand: undefined as unknown as Hand,
  };
  // The dealer of the first hand is the last seat: seat 0 is mano.
  deal(p, config.numPlayers - 1, 1);
  return p;
}

function deal(p: Game, dealer: number, handNumber: number): void {
  const n = playerCount(p);
  const previous = p.hand as Hand | undefined;
  const [deck, rngState] = shuffle(createDeck(p.config.noSotas), p.rngState);
  p.rngState = rngState;
  const lead = (dealer + 1) % n;
  const dealt: Card[][] = Array.from({ length: n }, () => []);
  // One card at a time to each player, starting with mano.
  for (let round = 0; round < 3; round++) {
    for (let i = 0; i < n; i++) {
      dealt[(lead + i) % n]!.push(deck[round * n + i]!);
    }
  }
  p.hand = newHand(handNumber, dealer, lead, dealt);
  if (isPicaHand(p, previous)) {
    p.hand.duels = PICA_PAIRS.map(([a, b]) => createDuel(p, a, b));
  }
}

function newHand(handNumber: number, dealer: number, lead: number, dealt: Card[][]): Hand {
  return {
    number: handNumber,
    dealer: dealer,
    lead: lead,
    dealt: dealt,
    inHand: dealt.map((c) => [...c]),
    tricks: [{ plays: [], result: null }],
    turn: lead,
    truco: { level: 0, canRaise: null, pending: null },
    envido: { chain: [], pending: null, result: null },
    flor: { chain: [], pending: null, result: null },
    end: null,
    toScore: null,
    scoreEntry: null,
    events: [],
    duels: null,
  };
}

/** Pica-pica follows a round hand when the leading team's score is inside the range. */
export function isPicaHand(p: Game, previous: Hand | undefined): boolean {
  const r = p.config.picaPica;
  if (p.config.numPlayers !== 6 || !r || !previous || previous.duels) return false;
  const max = Math.max(p.points[0], p.points[1]);
  return max >= r.from && max < r.to;
}

function createDuel(p: Game, a: number, b: number): Duel {
  const m = p.hand;
  const n = playerCount(p);
  const distance = (j: number) => (j - m.lead + n) % n;
  // The mano of the duel is the player closest to the table's mano.
  const localLead = distance(a) < distance(b) ? 0 : 1;
  const duel: Game = {
    config: { ...p.config, numPlayers: 2, picaPica: null },
    names: [p.names[a]!, p.names[b]!],
    points: [p.points[0], p.points[1]],
    winner: null,
    rngState: 0,
    hand: newHand(m.number, 1 - localLead, localLead, [m.dealt[a]!, m.dealt[b]!]),
  };
  return { seats: [a, b], game: duel, startScore: [p.points[0], p.points[1]] };
}

/** The duel of a seat and its place in it. */
export function duelOf(m: Hand, player: number): { duel: Duel; local: 0 | 1 } | null {
  for (const duel of m.duels ?? []) {
    const local = duel.seats.indexOf(player);
    if (local >= 0) return { duel: duel, local: local as 0 | 1 };
  }
  return null;
}

/** Adds what each duel scores to the game and ends the hand when all duels end. */
function syncPica(p: Game): void {
  const m = p.hand;
  const duels = m.duels!;
  const startScore = duels[0]!.startScore;
  const gained: [number, number] = [0, 0];
  for (const d of duels) {
    gained[0] += d.game.points[0] - d.startScore[0];
    gained[1] += d.game.points[1] - d.startScore[1];
  }
  p.points = [startScore[0] + gained[0], startScore[1] + gained[1]];
  const target = p.config.pointsToWin;
  p.winner = p.points[0] >= target || p.points[1] >= target ? (p.points[0] >= p.points[1] ? 0 : 1) : null;
  if (p.winner !== null || duels.every((d) => d.game.hand.end)) {
    const winner: Team = gained[0] >= gained[1] ? 0 : 1;
    m.end = { winner: winner, points: gained[winner], reason: 'picaPica' };
  } else {
    m.end = null;
  }
}

// ---------------------------------------------------------------- validation

/** Returns an error message if the action is invalid, or null if it is valid. */
export function validate(p: Game, a: Action): string | null {
  const m = p.hand;
  if (a.kind === 'nextHand') {
    if (p.winner !== null) return 'La partida terminó';
    if (!m.end) return 'La mano todavía no terminó';
    return null;
  }
  const voiceGame = p.config.callMode === 'voice';
  if (m.duels && a.kind === 'recordScore') {
    const d = Number.isInteger(a.player) ? duelOf(m, a.player) : null;
    if (!d) return 'Jugador inválido';
    return validate(d.duel.game, { ...a, player: d.local });
  }
  if (a.kind === 'recordScore') return validateScoreEntry(p, a);
  if (p.winner !== null) return 'La partida terminó';
  if (m.duels && m.end) return 'La mano terminó';
  if (m.end || m.toScore) return 'La mano terminó';
  if (!['playCard', 'callTruco', 'callEnvido', 'callFlor', 'respond', 'fold', 'closeHand'].includes(a.kind)) {
    return 'Acción desconocida';
  }
  if (voiceGame && ['callTruco', 'callEnvido', 'callFlor', 'respond'].includes(a.kind)) {
    return 'En esta mesa los cantos son a viva voz';
  }
  if (!Number.isInteger(a.player) || a.player < 0 || a.player >= playerCount(p)) {
    return 'Jugador inválido';
  }
  if (m.duels) {
    const d = duelOf(m, a.player)!;
    return validate(d.duel.game, { ...a, player: d.local });
  }
  const eq = teamOf(a.player);
  const callPending = m.truco.pending !== null || m.envido.pending !== null || m.flor.pending !== null;

  switch (a.kind) {
    case 'playCard': {
      if (typeof a.card !== 'object' || a.card === null) return 'Carta inválida';
      if (callPending) return 'Hay un canto esperando respuesta';
      if (m.turn !== a.player) return 'No es tu turno';
      if (!m.inHand[a.player]!.some((c) => sameCard(c, a.card))) return 'No tenés esa carta';
      return null;
    }
    case 'closeHand':
      if (!voiceGame) return 'En esta mesa la mano se cierra con los cantos';
      return null;
    case 'fold': {
      // With declared points calls are made out loud: anyone can fold at any time.
      if (voiceGame) return null;
      if (callPending) return 'Hay un canto esperando respuesta';
      if (m.turn !== a.player) return 'No es tu turno';
      return null;
    }
    case 'callTruco': {
      if (m.envido.pending) return 'Primero hay que responder el envido';
      if (m.flor.pending) return 'Primero hay que responder la flor';
      const pending = m.truco.pending;
      if (pending) {
        // Answering by raising: done by the team that received the call.
        if (pending.team === eq) return 'Tu equipo ya cantó';
        if (pending.level === 3) return 'No se puede subir más que vale cuatro';
        return null;
      }
      if (m.turn !== a.player) return 'No es tu turno';
      if (m.truco.level === 3) return 'Ya se cantó vale cuatro';
      if (m.truco.level > 0 && m.truco.canRaise !== eq) return 'El quiero lo tiene el otro equipo';
      return null;
    }
    case 'callEnvido': {
      if (!ENVIDO_CALLS.includes(a.call)) return 'Canto inválido';
      if (m.envido.result) return 'El envido ya se jugó';
      if (m.flor.chain.length > 0) return 'Se cantó flor: no hay envido';
      if (p.config.flor && hasFlor(m.dealt[a.player]!)) return 'Con flor no se canta envido';
      if (m.tricks.length > 1) return 'El envido solo se canta en la primera';
      if (playedInFirstTrick(m, a.player)) return 'Ya tiraste tu carta en la primera';
      const env = m.envido;
      if (env.pending) {
        // Raising the envido: done by the team that received it.
        if (env.pending.team === eq) return 'Tu equipo ya cantó';
        return canExtendChain(env.chain, a.call);
      }
      const pending = m.truco.pending;
      if (pending) {
        // Envido goes first: truco can be answered with envido.
        if (pending.team === eq) return 'Tu equipo cantó truco';
        if (pending.level !== 1) return 'Ya no se puede cantar envido';
        return null;
      }
      if (m.truco.level > 0) return 'Ya se quiso el truco';
      if (m.turn !== a.player) return 'No es tu turno';
      return null;
    }
    case 'callFlor':
      return validateFlor(p, a.player, a.call);
    case 'respond': {
      if (typeof a.accept !== 'boolean') return 'Respuesta inválida';
      if (m.flor.pending) {
        if (m.flor.pending.team === eq) return 'Le toca responder al otro equipo';
        if (a.accept && m.flor.chain.at(-1) === 'flor') return 'A la flor se le contesta con contraflor o achicándose';
        return null;
      }
      if (m.envido.pending) {
        if (m.envido.pending.team === eq) return 'Le toca responder al otro equipo';
        return null;
      }
      if (m.truco.pending) {
        if (m.truco.pending.team === eq) return 'Le toca responder al otro equipo';
        return null;
      }
      return 'No hay nada que responder';
    }
  }
}

function validateFlor(p: Game, player: number, call: FlorCall): string | null {
  const m = p.hand;
  const eq = teamOf(player);
  if (!p.config.flor) return 'En esta mesa no se juega con flor';
  if (!FLOR_CALLS.includes(call)) return 'Canto inválido';
  if (!hasFlor(m.dealt[player]!)) return 'No tenés flor';
  if (m.flor.result) return 'La flor ya se jugó';
  if (m.tricks.length > 1) return 'La flor se canta en la primera';
  const fp = m.flor.pending;
  if (fp) {
    if (fp.team === eq) return 'Tu equipo ya cantó';
    const last = m.flor.chain.at(-1);
    if (call === 'flor') return 'Ya se cantó flor';
    if (call === 'contraflor' && last !== 'flor') return 'Ya se cantó contraflor';
    if (call === 'contraflorAlResto' && last === 'contraflorAlResto') return 'Ya se cantó al resto';
    return null;
  }
  if (call !== 'flor') return 'Primero hay que cantar flor';
  if (playedInFirstTrick(m, player)) return 'Ya tiraste tu carta en la primera';
  if (m.envido.result) return 'El envido ya se jugó';
  if (m.envido.pending) return m.envido.pending.team === eq ? 'Tu equipo cantó envido' : null;
  const tp = m.truco.pending;
  if (tp) {
    if (tp.team === eq) return 'Tu equipo cantó truco';
    return tp.level === 1 ? null : 'Ya no se puede cantar flor';
  }
  if (m.truco.level > 0) return 'Ya se quiso el truco';
  if (m.turn !== player) return 'No es tu turno';
  return null;
}

function validateScoreEntry(p: Game, a: Extract<Action, { kind: 'recordScore' }>): string | null {
  if (p.config.callMode !== 'voice') return 'En esta mesa los puntos los cuenta el sistema';
  if (!Number.isInteger(a.player) || a.player < 0 || a.player >= playerCount(p)) return 'Jugador inválido';
  if (!p.hand.toScore) return 'Todavía no terminó la mano';
  const n = a.scoreEntry as Partial<ScoreEntry> | null;
  const pair = (x: unknown, max: number) =>
    Array.isArray(x) && x.length === 2 && x.every((v) => Number.isInteger(v) && v >= 0 && v <= max);
  if (typeof n !== 'object' || n === null) return 'Anotación inválida';
  const target = p.config.pointsToWin;
  if (!pair(n.truco, 4)) return 'Los puntos de la mano van de 0 a 4';
  if (n.truco![0] > 0 === n.truco![1] > 0) return 'La mano la gana un solo equipo';
  if (!pair(n.envido, target)) return `Los puntos del envido van de 0 a ${target}`;
  if (n.envido![0] > 0 && n.envido![1] > 0) return 'El envido lo gana un solo equipo';
  if (!pair(n.flor, target)) return `Los puntos de la flor van de 0 a ${target}`;
  if (!p.config.flor && (n.flor![0] > 0 || n.flor![1] > 0)) return 'En esta mesa no se juega con flor';
  return null;
}

function canExtendChain(chain: EnvidoCall[], call: EnvidoCall): string | null {
  if (chain.includes('faltaEnvido')) return 'Después de la falta no se puede subir';
  if (call === 'faltaEnvido') return null;
  if (call === 'realEnvido') {
    return chain.includes('realEnvido') ? 'Ya se cantó real envido' : null;
  }
  // call === 'envido'
  if (chain.includes('realEnvido')) return 'Después de real envido no va envido';
  if (chain.filter((c) => c === 'envido').length >= 2) return 'Ya se cantó envido dos veces';
  return null;
}

// ---------------------------------------------------------------- applying actions

export function applyAction(game: Game, a: Action): Result {
  const error = validate(game, a);
  if (error) return { ok: false, error };
  const p = structuredClone(game);
  const m = p.hand;

  if (m.duels && a.kind !== 'nextHand') {
    const d = duelOf(m, a.player)!;
    const r = applyAction(d.duel.game, { ...a, player: d.local });
    if (!r.ok) return r;
    d.duel.game = r.game;
    syncPica(p);
    return { ok: true, game: p };
  }

  switch (a.kind) {
    case 'nextHand':
      deal(p, (m.dealer + 1) % playerCount(p), m.number + 1);
      break;

    case 'playCard':
      playCard(p, a.player, a.card);
      break;

    case 'closeHand':
      m.toScore = { reason: 'close', suggestedWinner: null, player: a.player };
      m.events.push({ kind: 'close', player: a.player });
      break;

    case 'recordScore':
      recordScore(p, a.player, a.scoreEntry);
      break;

    case 'fold':
      m.events.push({ kind: 'fold', player: a.player });
      if (p.config.callMode === 'voice') {
        m.toScore = { reason: 'fold', suggestedWinner: other(teamOf(a.player)), player: a.player };
        break;
      }
      endHand(p, other(teamOf(a.player)), handValue(m), 'fold');
      break;

    case 'callTruco': {
      const eq = teamOf(a.player);
      const pending = m.truco.pending;
      if (pending) {
        // Raising means accepting the previous call.
        m.truco.level = pending.level;
        m.truco.canRaise = eq;
      }
      const level = (m.truco.level + 1) as 1 | 2 | 3;
      m.truco.pending = { level: level, team: eq, player: a.player };
      m.events.push({ kind: 'truco', player: a.player, level: level });
      break;
    }

    case 'callEnvido':
      m.envido.chain.push(a.call);
      m.envido.pending = { team: teamOf(a.player), player: a.player };
      m.events.push({ kind: 'envido', player: a.player, call: a.call });
      break;

    case 'callFlor': {
      const eq = teamOf(a.player);
      m.events.push({ kind: 'flor', player: a.player, call: a.call });
      if (a.call === 'flor') {
        // Flor cancels the envido.
        m.envido.pending = null;
        m.envido.chain = [];
      }
      m.flor.chain.push(a.call);
      const rivalHasFlor = m.dealt.some((c, j) => teamOf(j) !== eq && hasFlor(c));
      if (a.call === 'flor' && !rivalHasFlor) {
        resolveFlor(p, { accepted: false, winner: eq, points: 3, tantos: null });
      } else {
        m.flor.pending = { team: eq, player: a.player };
      }
      break;
    }

    case 'respond':
      if (m.flor.pending) {
        m.events.push({ kind: 'response', player: a.player, accept: a.accept, a: 'flor' });
        const caller = m.flor.pending.team;
        const chain = m.flor.chain;
        if (a.accept) {
          const tantos = m.dealt.map(florTanto);
          const best = Math.max(...tantos.map((t) => t ?? -1));
          const winner = teamOf(orderFromLead(p).find((j) => tantos[j] === best)!);
          const points = chain.at(-1) === 'contraflorAlResto' ? faltaPoints(p) : 6;
          resolveFlor(p, { accepted: true, winner: winner, points: points, tantos });
        } else {
          // Backing down against flor, or declining the contraflor.
          const points = chain.at(-1) === 'contraflorAlResto' && chain.includes('contraflor') ? 6 : 4;
          resolveFlor(p, { accepted: false, winner: caller, points: points, tantos: null });
        }
        break;
      }
      if (m.envido.pending) {
        m.events.push({ kind: 'response', player: a.player, accept: a.accept, a: 'envido' });
        resolveEnvido(p, a.accept);
      } else {
        const pending = m.truco.pending!;
        m.events.push({ kind: 'response', player: a.player, accept: a.accept, a: 'truco' });
        m.truco.pending = null;
        if (a.accept) {
          m.truco.level = pending.level;
          m.truco.canRaise = teamOf(a.player);
        } else {
          // Declined: the caller gets what the hand was worth before the call.
          endHand(p, pending.team, pending.level, 'declined');
        }
      }
      break;
  }
  return { ok: true, game: p };
}

function playCard(p: Game, player: number, card: Card): void {
  const m = p.hand;
  const held = m.inHand[player]!;
  held.splice(held.findIndex((c) => sameCard(c, card)), 1);
  const trick = currentTrick(m);
  trick.plays.push({ player: player, card: card });
  m.events.push({ kind: 'card', player: player, card: card });

  if (trick.plays.length < playerCount(p)) {
    m.turn = (player + 1) % playerCount(p);
    return;
  }

  // Trick complete
  const { result: result, opener: opener } = resolveTrick(trick);
  trick.result = result;
  m.events.push({ kind: 'trick', number: m.tricks.length, result: result });

  const winner = handWinner(
    m.tricks.map((b) => b.result!),
    teamOf(m.lead),
  );
  if (winner !== null) {
    if (p.config.callMode === 'voice') {
      // By voice: the app doesn't know what was called; it is recorded at the end.
      m.toScore = { reason: 'tricks', suggestedWinner: winner, player: null };
    } else {
      endHand(p, winner, handValue(m), 'tricks');
    }
    return;
  }
  m.tricks.push({ plays: [], result: null });
  m.turn = opener;
}

/** Who wins the trick and who opens the next one. */
export function resolveTrick(trick: Trick): { result: Team | 'parda'; opener: number } {
  const max = Math.max(...trick.plays.map((j) => trucoValue(j.card)));
  const top = trick.plays.filter((j) => trucoValue(j.card) === max);
  const opener = top[0]!.player;
  const teams = new Set(top.map((j) => teamOf(j.player)));
  const result = teams.size === 1 ? teamOf(opener) : 'parda';
  return { result: result, opener: opener };
}

/** Winner of the hand from the results of the tricks played, or null if it goes on. */
export function handWinner(r: (Team | 'parda')[], leadTeam: Team): Team | null {
  const won = [0, 1].map((e) => r.filter((x) => x === e).length);
  if (won[0]! >= 2) return 0;
  if (won[1]! >= 2) return 1;
  const [b1, b2, b3] = r;
  if (b2 === undefined) return null;
  if (b1 === 'parda') {
    if (b2 !== 'parda') return b2;
    if (b3 === undefined) return null;
    return b3 === 'parda' ? leadTeam : b3;
  }
  // b1 was won by a team
  if (b2 === 'parda') return b1!;
  if (b3 === undefined) return null;
  // One each: if the third is parda, the winner of the first wins.
  return b3 === 'parda' ? b1! : b3;
}

function faltaPoints(p: Game): number {
  return p.config.pointsToWin - Math.max(p.points[0], p.points[1]);
}

function chainValue(p: Game, chain: EnvidoCall[]): number {
  if (chain.includes('faltaEnvido')) return faltaPoints(p);
  return chain.reduce((s, c) => s + (c === 'envido' ? 2 : 3), 0);
}

function resolveEnvido(p: Game, accept: boolean): void {
  const m = p.hand;
  const env = m.envido;
  const caller = env.pending!.team;
  env.pending = null;

  let result: EnvidoResult;
  if (!accept) {
    const previous = env.chain.slice(0, -1);
    result = {
      accepted: false,
      winner: caller,
      points: previous.length === 0 ? 1 : chainValue(p, previous),
      tantos: null,
    };
  } else {
    const tantos = m.dealt.map(tanto);
    const best = Math.max(...tantos);
    // Tie: the player closest to mano wins.
    const winningPlayer = orderFromLead(p).find((j) => tantos[j] === best)!;
    result = {
      accepted: true,
      winner: teamOf(winningPlayer),
      points: chainValue(p, env.chain),
      tantos,
    };
  }
  env.result = result;
  m.events.push({ kind: 'envidoResolved', result: result });
  addPoints(p, result.winner, result.points);
  if (p.winner !== null) {
    m.end = { winner: result.winner, points: 0, reason: 'gameOver' };
    m.truco.pending = null;
  }
}

function resolveFlor(p: Game, result: FlorResult): void {
  const m = p.hand;
  m.flor.pending = null;
  m.flor.result = result;
  m.events.push({ kind: 'florResolved', result: result });
  addPoints(p, result.winner, result.points);
  if (p.winner !== null) {
    m.end = { winner: result.winner, points: 0, reason: 'gameOver' };
    m.truco.pending = null;
  }
}

function endHand(p: Game, winner: Team, points: number, reason: EndReason): void {
  const m = p.hand;
  m.end = { winner: winner, points: points, reason: reason };
  m.events.push({ kind: 'handEnd', winner: winner, points: points, reason: reason });
  addPoints(p, winner, points);
}

function recordScore(p: Game, player: number, n: ScoreEntry): void {
  const m = p.hand;
  const total = (x: ScoreEntry, eq: Team) => x.truco[eq] + x.envido[eq] + x.flor[eq];
  // Correction: subtract what was recorded before.
  if (m.scoreEntry) {
    p.points[0] -= total(m.scoreEntry, 0);
    p.points[1] -= total(m.scoreEntry, 1);
  }
  const scoreEntry: ScoreEntry = {
    truco: [n.truco[0], n.truco[1]],
    envido: [n.envido[0], n.envido[1]],
    flor: [n.flor[0], n.flor[1]],
  };
  p.points[0] += total(scoreEntry, 0);
  p.points[1] += total(scoreEntry, 1);
  m.scoreEntry = scoreEntry;
  const handWinner: Team = scoreEntry.truco[0] > 0 ? 0 : 1;
  m.end = { winner: handWinner, points: scoreEntry.truco[handWinner], reason: 'scored' };
  m.events.push({ kind: 'scored', player: player, scoreEntry: scoreEntry });
  // Envido and flor count first: if they take a team to the target, that team wins.
  const target = p.config.pointsToWin;
  const beforeHand: [number, number] = [p.points[0] - scoreEntry.truco[0], p.points[1] - scoreEntry.truco[1]];
  if (beforeHand[0] >= target) p.winner = 0;
  else if (beforeHand[1] >= target) p.winner = 1;
  else if (p.points[handWinner] >= target) p.winner = handWinner;
  else p.winner = null;
}

function addPoints(p: Game, team: Team, points: number): void {
  p.points[team] += points;
  if (p.winner === null && p.points[team] >= p.config.pointsToWin) {
    p.winner = team;
  }
}
