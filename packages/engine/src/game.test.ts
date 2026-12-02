import { describe, expect, it } from 'vitest';
import type { Card, Rank, Suit } from './cards.ts';
import {
  type Action,
  type Config,
  type Game,
} from './types.ts';
import {
  applyAction,
  createGame,
  handWinner,
  resolveTrick,
} from './game.ts';
import { viewFor } from './view.ts';

const c = (number: Rank, suit: Suit): Card => ({ number: number, suit: suit });

/** Game with hand-picked cards. Seat 0 is mano. */
function gameWith(hands: Card[][], config: Partial<Config> = {}): Game {
  const cfg: Config = { numPlayers: hands.length as 2 | 4 | 6, pointsToWin: 30, ...config };
  const p = createGame(cfg, hands.map((_, i) => `J${i}`), 1);
  p.hand.dealt = hands.map((m) => [...m]);
  p.hand.inHand = hands.map((m) => [...m]);
  return p;
}

/** Applies actions in order; fails the test if any is invalid. */
function run(p: Game, ...actions: Action[]): Game {
  for (const a of actions) {
    const r = applyAction(p, a);
    if (!r.ok) throw new Error(`${JSON.stringify(a)}: ${r.error}`);
    p = r.game;
  }
  return p;
}

const play = (player: number, card: Card): Action => ({ kind: 'playCard', player: player, card: card });
const accept = (player: number): Action => ({ kind: 'respond', player: player, accept: true });
const decline = (player: number): Action => ({ kind: 'respond', player: player, accept: false });
const truco = (player: number): Action => ({ kind: 'callTruco', player: player });
const envido = (player: number, call: 'envido' | 'realEnvido' | 'faltaEnvido' = 'envido'): Action => ({
  kind: 'callEnvido',
  player: player,
  call: call,
});

// Fixed hands for 2 players
const STRONG = [c(1, 'swords'), c(7, 'swords'), c(3, 'coins')]; // tanto 7+1+20 = 28
const WEAK = [c(4, 'cups'), c(5, 'cups'), c(6, 'clubs')]; // tanto 29

describe("handWinner", () => {
  it.each([
    [[0, 0], 0],
    [[1, 0, 1], 1],
    [[0, 'parda'], 0],
    [['parda', 1], 1],
    [['parda', 'parda', 0], 0],
    [['parda', 'parda', 'parda'], 1], // gana el equipo del mano (1 en este caso)
    [[0, 1, 'parda'], 0],
    [[1, 0, 'parda'], 1],
    [[0, 1], null],
    [['parda', 'parda'], null],
    [[0], null],
  ] as const)('%j → %s', (tricks, expected) => {
    expect(handWinner([...tricks], 1)).toBe(expected);
  });
});

describe("resolveTrick", () => {
  it("a tie between teams is parda and the first to play the top card opens", () => {
    const r = resolveTrick({
      plays: [
        { player: 1, card: c(3, 'coins') },
        { player: 2, card: c(4, 'coins') },
        { player: 3, card: c(5, 'coins') },
        { player: 0, card: c(3, 'cups') },
      ],
      result: null,
    });
    expect(r).toEqual({ result: 'parda', opener: 1 });
  });

  it("a tie between partners is won by their team", () => {
    const r = resolveTrick({
      plays: [
        { player: 0, card: c(3, 'coins') },
        { player: 1, card: c(4, 'coins') },
        { player: 2, card: c(3, 'cups') },
        { player: 3, card: c(5, 'coins') },
      ],
      result: null,
    });
    expect(r).toEqual({ result: 0, opener: 0 });
  });
});

describe("a hand without calls", () => {
  it("winning two tricks scores 1", () => {
    let p = gameWith([STRONG, WEAK]);
    p = run(p, play(0, c(1, 'swords')), play(1, c(4, 'cups')));
    expect(p.hand.turn).toBe(0); // the winner opens
    p = run(p, play(0, c(7, 'swords')), play(1, c(5, 'cups')));
    expect(p.hand.end).toEqual({ winner: 0, points: 1, reason: 'tricks' });
    expect(p.points).toEqual([1, 0]);
  });

  it("cannot play out of turn or a card you don't have", () => {
    const p = gameWith([STRONG, WEAK]);
    expect(applyAction(p, play(1, c(4, 'cups')))).toEqual({ ok: false, error: 'No es tu turno' });
    expect(applyAction(p, play(0, c(4, 'cups')))).toEqual({ ok: false, error: 'No tenés esa carta' });
  });

  it("the next hand rotates the dealer and mano", () => {
    let p = gameWith([STRONG, WEAK]);
    p = run(p, { kind: 'fold', player: 0 }, { kind: 'nextHand' });
    expect(p.hand.number).toBe(2);
    expect(p.hand.lead).toBe(1);
    expect(p.hand.turn).toBe(1);
    expect(p.hand.inHand.every((m) => m.length === 3)).toBe(true);
  });
});

describe("truco", () => {
  it("accepted is worth 2", () => {
    let p = gameWith([STRONG, WEAK]);
    p = run(p, truco(0), accept(1));
    p = run(p, play(0, c(1, 'swords')), play(1, c(4, 'cups')));
    p = run(p, play(0, c(7, 'swords')), play(1, c(5, 'cups')));
    expect(p.points).toEqual([2, 0]);
  });

  it("declined gives 1 to the caller and ends the hand", () => {
    let p = gameWith([STRONG, WEAK]);
    p = run(p, truco(0), decline(1));
    expect(p.hand.end?.reason).toBe('declined');
    expect(p.points).toEqual([1, 0]);
  });

  it("retruco as an answer, and a declined vale cuatro gives 3", () => {
    let p = gameWith([STRONG, WEAK]);
    p = run(p, truco(0), truco(1)); // retruco
    expect(p.hand.truco.level).toBe(1);
    p = run(p, truco(0)); // vale cuatro
    p = run(p, decline(1));
    expect(p.points).toEqual([3, 0]);
  });

  it("only the team that accepted can raise", () => {
    let p = gameWith([STRONG, WEAK]);
    p = run(p, truco(0), accept(1), play(0, c(3, 'coins')));
    // Player 1's turn, who holds the quiero: can call retruco
    expect(applyAction(p, truco(1)).ok).toBe(true);
    p = run(p, play(1, c(6, 'clubs')));
    // Player 0 won the trick and has the turn, but player 1 holds the quiero
    expect(applyAction(p, truco(0))).toEqual({ ok: false, error: 'El quiero lo tiene el otro equipo' });
  });

  it("cannot play a card while a call is pending", () => {
    const p = run(gameWith([STRONG, WEAK]), truco(0));
    expect(applyAction(p, play(0, c(1, 'swords')))).toEqual({
      ok: false,
      error: 'Hay un canto esperando respuesta',
    });
  });
});

describe("envido", () => {
  it("accepted: the highest tanto wins", () => {
    let p = gameWith([STRONG, WEAK]);
    p = run(p, envido(0), accept(1));
    expect(p.hand.envido.result).toEqual({ accepted: true, winner: 1, points: 2, tantos: [28, 29] });
    expect(p.points).toEqual([0, 2]);
  });

  it("tie: the player closest to mano wins", () => {
    let p = gameWith([
      [c(7, 'coins'), c(6, 'coins'), c(4, 'clubs')], // 33, mano
      [c(7, 'cups'), c(6, 'cups'), c(4, 'swords')], // 33
    ]);
    p = run(p, envido(1 - 1), accept(1));
    expect(p.hand.envido.result?.winner).toBe(0);
  });

  it.each([
    [['envido'], 2, 1],
    [['envido', 'envido'], 4, 2],
    [['realEnvido'], 3, 1],
    [['envido', 'realEnvido'], 5, 2],
    [['envido', 'envido', 'realEnvido'], 7, 4],
  ] as const)('cadena %j vale %i querida y %i no querida', (chain, ifAccepted, ifDeclined) => {
    const call = (p: Game) =>
      chain.reduce((acc, call, i) => run(acc, envido(i % 2, call)), p);
    const respondingTeam = chain.length % 2; // the team that didn't make the last call answers
    const q = run(call(gameWith([STRONG, WEAK])), accept(respondingTeam));
    expect(q.hand.envido.result?.points).toBe(ifAccepted);
    const n = run(call(gameWith([STRONG, WEAK])), decline(respondingTeam));
    expect(n.hand.envido.result?.points).toBe(ifDeclined);
  });

  it("falta envido is worth what the leader needs to win", () => {
    let p = gameWith([STRONG, WEAK], { pointsToWin: 18 });
    p.points = [10, 4];
    p = run(p, envido(0, 'faltaEnvido'), accept(1));
    expect(p.hand.envido.result?.points).toBe(8);
    expect(p.points).toEqual([10, 12]);
  });

  it("only in the first trick and before playing", () => {
    let p = gameWith([STRONG, WEAK]);
    p = run(p, play(0, c(3, 'coins')));
    expect(applyAction(p, envido(1)).ok).toBe(true);
    p = run(p, play(1, c(6, 'clubs')));
    expect(applyAction(p, envido(0)).ok).toBe(false);
  });

  it("envido goes first", () => {
    let p = gameWith([STRONG, WEAK]);
    p = run(p, truco(0), envido(1), accept(0));
    expect(p.hand.envido.result?.winner).toBe(1);
    // The truco is still waiting for an answer
    expect(p.hand.truco.pending?.level).toBe(1);
    p = run(p, accept(1));
    expect(p.hand.truco.level).toBe(1);
  });

  it("after truco is accepted there is no envido", () => {
    const p = run(gameWith([STRONG, WEAK]), truco(0), accept(1));
    expect(applyAction(p, envido(0)).ok).toBe(false);
  });
});

describe("without sotas", () => {
  it("deals from a deck without 10s", () => {
    for (let seed = 1; seed <= 30; seed++) {
      const p = createGame({ numPlayers: 4, pointsToWin: 30, noSotas: true }, ['A', 'B', 'C', 'D'], seed);
      expect(p.hand.dealt.flat().some((x) => x.number === 10)).toBe(false);
    }
  });
});

describe("folding and end of game", () => {
  it("folding gives the rival what the hand is worth", () => {
    let p = gameWith([STRONG, WEAK]);
    p = run(p, truco(0), accept(1), { kind: 'fold', player: 0 });
    expect(p.points).toEqual([0, 2]);
  });

  it("the game ends when a team reaches the points", () => {
    let p = gameWith([STRONG, WEAK], { pointsToWin: 18 });
    p.points = [17, 0];
    p = run(p, truco(0), decline(1));
    expect(p.winner).toBe(0);
    expect(applyAction(p, { kind: 'nextHand' }).ok).toBe(false);
  });

  it("if envido wins the game, the hand ends", () => {
    let p = gameWith([STRONG, WEAK], { pointsToWin: 18 });
    p.points = [0, 16];
    p = run(p, envido(0), accept(1));
    expect(p.winner).toBe(1);
    expect(p.hand.end?.reason).toBe('gameOver');
  });
});

describe("four players", () => {
  const hands = [
    [c(1, 'swords'), c(4, 'coins'), c(5, 'coins')],
    [c(3, 'cups'), c(4, 'cups'), c(5, 'cups')],
    [c(2, 'coins'), c(6, 'coins'), c(6, 'cups')],
    [c(1, 'clubs'), c(4, 'clubs'), c(5, 'clubs')],
  ];

  it("they play in order and the team of the highest card wins", () => {
    let p = gameWith(hands);
    p = run(p, play(0, c(4, 'coins')), play(1, c(3, 'cups')), play(2, c(2, 'coins')), play(3, c(4, 'clubs')));
    expect(p.hand.tricks[0]!.result).toBe(1);
    expect(p.hand.turn).toBe(1);
  });

  it("anyone on the rival team can answer", () => {
    const p = run(gameWith(hands), truco(0));
    expect(applyAction(p, accept(3)).ok).toBe(true);
    expect(applyAction(p, accept(2)).ok).toBe(false);
  });
});

describe("malformed actions (coming from the network)", () => {
  it.each([
    [{ kind: 'playCard', player: 0 }, 'Carta inválida'],
    [{ kind: 'callEnvido', player: 0, call: 'flor' }, 'Canto inválido'],
    [{ kind: 'respond', player: 1 }, 'Respuesta inválida'],
    [{ kind: 'cheat', player: 0 }, 'Acción desconocida'],
    [{ kind: 'fold', player: 7 }, 'Jugador inválido'],
  ])('%j → %s', (action, error) => {
    expect(applyAction(gameWith([STRONG, WEAK]), action as unknown as Action)).toEqual({ ok: false, error });
  });
});

describe("view", () => {
  it('does not show other players\' cards', () => {
    const p = gameWith([STRONG, WEAK]);
    const v = viewFor(p, 1);
    expect(v.myCards).toEqual(WEAK);
    expect(JSON.stringify(v)).not.toContain('"espada"');
    expect(v.players[0]!.cardsInHand).toBe(3);
  });

  it("shows what each player can do", () => {
    const p = gameWith([STRONG, WEAK]);
    expect(viewFor(p, 0).actions).toMatchObject({
      playCard: true,
      truco: 1,
      envido: ['envido', 'realEnvido', 'faltaEnvido'],
      respond: false,
    });
    expect(viewFor(p, 1).actions.playCard).toBe(false);
  });

  it("the shared screen has no hand and no actions", () => {
    const v = viewFor(gameWith([STRONG, WEAK]), null);
    expect(v.myCards).toEqual([]);
    expect(v.actions.playCard).toBe(false);
  });
});

describe("voice mode", () => {
  const voiceGame = (pointsToWin: 18 | 24 | 30 = 30) => gameWith([STRONG, WEAK], { callMode: 'voice', pointsToWin: pointsToWin });
  /** Records the hand for one team and, if there was one, the envido for a team. */
  const recordScore = (player: number, hand: [0 | 1, number], envido: [0 | 1, number] | null = null): Action => {
    const truco: [number, number] = [0, 0];
    truco[hand[0]] = hand[1];
    const env: [number, number] = [0, 0];
    if (envido) env[envido[0]] = envido[1];
    return { kind: 'recordScore', player: player, scoreEntry: { truco, envido: env, flor: [0, 0] } };
  };

  it("no call buttons", () => {
    const p = voiceGame();
    expect(applyAction(p, truco(0))).toEqual({ ok: false, error: 'En esta mesa los cantos son a viva voz' });
    expect(viewFor(p, 0).actions).toMatchObject({ truco: null, envido: [], closeHand: true, fold: true, recordScore: false });
    expect(viewFor(p, 1).actions.fold).toBe(true);
  });

  it("when the tricks end it does not score by itself: it waits for the entry", () => {
    let p = voiceGame();
    p = run(p, play(0, c(1, 'swords')), play(1, c(4, 'cups')), play(0, c(7, 'swords')), play(1, c(5, 'cups')));
    expect(p.hand.toScore).toEqual({ reason: 'tricks', suggestedWinner: 0, player: null });
    expect(p.hand.end).toBeNull();
    expect(p.points).toEqual([0, 0]);
    expect(applyAction(p, { kind: 'nextHand' }).ok).toBe(false);
    // The view shows the tantos to help with the envido
    expect(viewFor(p, 1).hand.tantos).toEqual([28, 29]);
  });

  it("recording adds hand and envido, and can be corrected before the next hand", () => {
    let p = run(voiceGame(), { kind: 'closeHand', player: 1 });
    expect(applyAction(p, play(0, c(1, 'swords'))).ok).toBe(false);
    p = run(p, recordScore(1, [0, 2], [1, 2]));
    expect(p.points).toEqual([2, 2]);
    expect(p.hand.end?.reason).toBe('scored');
    p = run(p, recordScore(0, [0, 3], null)); // correction
    expect(p.points).toEqual([3, 0]);
    p = run(p, { kind: 'nextHand' });
    expect(p.hand.scoreEntry).toBeNull();
    expect(applyAction(p, recordScore(0, [0, 1])).ok).toBe(false);
  });

  it("validates what is recorded", () => {
    const p = run(voiceGame(18), { kind: 'closeHand', player: 0 });
    expect(applyAction(p, recordScore(0, [0, 5])).ok).toBe(false);
    expect(applyAction(p, recordScore(0, [0, 1], [1, 19]))).toEqual({ ok: false, error: 'Los puntos del envido van de 0 a 18' });
    const both = { kind: 'recordScore', player: 0, scoreEntry: { truco: [1, 2], envido: [0, 0], flor: [0, 0] } } as Action;
    expect(applyAction(p, both)).toEqual({ ok: false, error: 'La mano la gana un solo equipo' });
    const withFlor = { kind: 'recordScore', player: 0, scoreEntry: { truco: [1, 0], envido: [0, 0], flor: [3, 0] } } as Action;
    expect(applyAction(p, withFlor)).toEqual({ ok: false, error: 'En esta mesa no se juega con flor' });
  });

  it("whoever gets there first wins, counting envido before the hand", () => {
    let p = voiceGame(18);
    p.points = [16, 17];
    p = run(p, { kind: 'closeHand', player: 0 }, recordScore(0, [1, 1], [0, 2]));
    expect(p.winner).toBe(0); // the envido takes team 0 to 18 before the hand takes team 1
  });

  it("folding closes the hand and suggests the rival as winner, at any time", () => {
    const p = run(voiceGame(), { kind: 'fold', player: 1 }); // not their turn
    expect(p.hand.toScore).toEqual({ reason: 'fold', suggestedWinner: 0, player: 1 });
    expect(p.points).toEqual([0, 0]);
  });

  it("with flor enabled, flor is recorded separately and counts before the hand", () => {
    let p = gameWith([STRONG, WEAK], { callMode: 'voice', flor: true, pointsToWin: 18 });
    p.points = [15, 17];
    p = run(p, { kind: 'closeHand', player: 0 });
    p = run(p, { kind: 'recordScore', player: 0, scoreEntry: { truco: [0, 1], envido: [0, 0], flor: [3, 0] } });
    expect(p.points).toEqual([18, 18]);
    expect(p.winner).toBe(0);
  });

  it("in buttons mode nothing is recorded by hand", () => {
    const p = gameWith([STRONG, WEAK]);
    expect(applyAction(p, { kind: 'closeHand', player: 0 }).ok).toBe(false);
  });
});

describe("flor", () => {
  const FLOR_SWORDS = [c(7, 'swords'), c(6, 'swords'), c(1, 'swords')]; // 34
  const FLOR_CUPS = [c(5, 'cups'), c(4, 'cups'), c(12, 'cups')]; // 29
  const NOTHING = [c(4, 'coins'), c(5, 'clubs'), c(6, 'cups')];
  const flor = (player: number, call: 'flor' | 'contraflor' | 'contraflorAlResto' = 'flor'): Action => ({
    kind: 'callFlor',
    player: player,
    call: call,
  });
  const withFlor = (hands: Card[][]) => gameWith(hands, { flor: true });

  it("only at tables with flor and if you have it", () => {
    expect(applyAction(gameWith([FLOR_SWORDS, NOTHING]), flor(0))).toEqual({ ok: false, error: 'En esta mesa no se juega con flor' });
    expect(applyAction(withFlor([NOTHING, FLOR_SWORDS]), flor(0))).toEqual({ ok: false, error: 'No tenés flor' });
  });

  it("if the rival has no flor, it scores 3 without an answer", () => {
    const p = run(withFlor([FLOR_SWORDS, NOTHING]), flor(0));
    expect(p.points).toEqual([3, 0]);
    expect(p.hand.flor.result).toMatchObject({ winner: 0, points: 3 });
    expect(applyAction(p, envido(1)).ok).toBe(false);
  });

  it("with flor you cannot call envido, and flor cancels a called envido", () => {
    expect(applyAction(withFlor([FLOR_SWORDS, NOTHING]), envido(0))).toEqual({ ok: false, error: 'Con flor no se canta envido' });
    let p = withFlor([NOTHING, FLOR_SWORDS]);
    p = run(p, envido(0), flor(1));
    expect(p.hand.envido.pending).toBeNull();
    expect(p.points).toEqual([0, 3]);
  });

  it("flor against flor: backing down gives 4 to the caller", () => {
    let p = withFlor([FLOR_CUPS, FLOR_SWORDS]);
    p = run(p, flor(0));
    expect(applyAction(p, accept(1)).ok).toBe(false);
    p = run(p, decline(1));
    expect(p.points).toEqual([4, 0]);
  });

  it("accepted contraflor: the highest flor wins and it is worth 6", () => {
    const p = run(withFlor([FLOR_CUPS, FLOR_SWORDS]), flor(0), flor(1, 'contraflor'), accept(0));
    expect(p.hand.flor.result).toMatchObject({ accepted: true, winner: 1, points: 6, tantos: [29, 34] });
    expect(p.points).toEqual([0, 6]);
  });

  it("contraflor al resto is worth the falta", () => {
    let p = withFlor([FLOR_SWORDS, FLOR_CUPS]);
    p.points = [20, 10];
    p = run(p, flor(0), flor(1, 'contraflorAlResto'), accept(0));
    expect(p.hand.flor.result?.points).toBe(10);
    expect(p.winner).toBe(0);
  });

  it("a pending flor is answered before anything else", () => {
    const p = run(withFlor([FLOR_CUPS, FLOR_SWORDS]), flor(0));
    expect(applyAction(p, play(0, c(5, 'cups'))).ok).toBe(false);
    expect(applyAction(p, truco(1)).ok).toBe(false);
  });
});

describe("six players (round)", () => {
  const hands = [
    [c(1, 'swords'), c(4, 'coins'), c(5, 'coins')],
    [c(3, 'clubs'), c(4, 'clubs'), c(5, 'clubs')],
    [c(6, 'coins'), c(6, 'cups'), c(7, 'cups')],
    [c(12, 'coins'), c(11, 'coins'), c(10, 'cups')],
    [c(4, 'cups'), c(5, 'cups'), c(6, 'clubs')],
    [c(2, 'swords'), c(12, 'cups'), c(11, 'cups')],
  ];

  it("three against three, alternating, and the trick goes to the team of the highest card", () => {
    let p = gameWith(hands);
    expect(viewFor(p, 0).players.map((j) => j.team)).toEqual([0, 1, 0, 1, 0, 1]);
    p = run(p, ...hands.map((m, i) => play(i, m[0]!)));
    expect(p.hand.tricks[0]!.result).toBe(0);
    expect(p.hand.turn).toBe(0);
  });

  it("envido is won by the highest tanto of the six", () => {
    const p = run(gameWith(hands), envido(0), accept(1));
    expect(p.hand.envido.result).toMatchObject({ winner: 0, points: 2, tantos: [29, 29, 33, 20, 29, 20] });
  });

  it("deals to six, also without sotas", () => {
    const p = createGame({ numPlayers: 6, pointsToWin: 30, noSotas: true }, ['A', 'B', 'C', 'D', 'E', 'F'], 7);
    const all = p.hand.dealt.flat();
    expect(all).toHaveLength(18);
    expect(new Set(all.map((x) => `${x.number}-${x.suit}`)).size).toBe(18);
  });
});

describe("pica-pica", () => {
  const names = ['A', 'B', 'C', 'D', 'E', 'F'];
  const config: Config = { numPlayers: 6, pointsToWin: 30, callMode: 'buttons', picaPica: { from: 5, to: 20 } };

  /** Ends the round hand with a declined truco and moves to the next one. */
  function finishRoundHand(p: Game): Game {
    const who = p.hand.turn;
    p = run(p, truco(who), decline((who + 1) % 6));
    return run(p, { kind: 'nextHand' });
  }

  it("outside the range every hand is round", () => {
    let p = createGame(config, names, 3);
    p = finishRoundHand(p);
    expect(p.hand.duels).toBeNull();
  });

  it("inside the range it alternates: a round hand and a pica-pica hand with three duels of opposite players", () => {
    let p = createGame(config, names, 3);
    p.points = [6, 2];
    p = finishRoundHand(p);
    expect(p.hand.duels?.map((d) => d.seats)).toEqual([[0, 3], [4, 1], [2, 5]]);
    // Each duel has the cards dealt to those seats
    expect(p.hand.duels![0]!.game.hand.dealt).toEqual([p.hand.dealt[0], p.hand.dealt[3]]);
    // Each player's view is their duel
    const v = viewFor(p, 4);
    expect(v.players.map((j) => j.name)).toEqual(['E', 'B']);
    expect(v.pica?.seats).toEqual([4, 1]);
  });

  it("each duel scores for its team and the hand ends when all three end", () => {
    let p = createGame(config, names, 3);
    p.points = [6, 2];
    p = finishRoundHand(p);
    const before = [...p.points];
    // In each duel, the player with the turn calls truco and the rival declines
    for (const d of p.hand.duels!) {
      const local = d.game.hand.turn;
      const seat = d.seats[local]!;
      const rival = d.seats[1 - local]!;
      expect(applyAction(p, { kind: 'nextHand' }).ok).toBe(false);
      p = run(p, truco(seat), decline(rival));
    }
    expect(p.points[0] + p.points[1]).toBe(before[0]! + before[1]! + 3);
    expect(p.hand.end?.reason).toBe('picaPica');
    // After pica-pica a round hand comes back
    p = run(p, { kind: 'nextHand' });
    expect(p.hand.duels).toBeNull();
  });

  it("cannot play in someone else's duel", () => {
    let p = createGame(config, names, 3);
    p.points = [6, 2];
    p = finishRoundHand(p);
    const d = p.hand.duels![0]!;
    const local = d.game.hand.turn;
    // The rival in this duel cannot play out of turn; their action is validated in their duel
    expect(applyAction(p, truco(d.seats[1 - local]!)).ok).toBe(false);
  });

  it("without pica-pica configured, it never happens", () => {
    let p = createGame({ ...config, picaPica: null }, names, 3);
    p.points = [6, 2];
    p = finishRoundHand(p);
    expect(p.hand.duels).toBeNull();
  });
});
