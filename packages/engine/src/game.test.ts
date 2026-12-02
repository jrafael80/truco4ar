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

/** Partida con cartas elegidas a mano. El asiento 0 es mano. */
function gameWith(hands: Card[][], config: Partial<Config> = {}): Game {
  const cfg: Config = { numPlayers: hands.length as 2 | 4 | 6, pointsToWin: 30, ...config };
  const p = createGame(cfg, hands.map((_, i) => `J${i}`), 1);
  p.hand.dealt = hands.map((m) => [...m]);
  p.hand.inHand = hands.map((m) => [...m]);
  return p;
}

/** Aplica acciones en orden; falla el test si alguna no vale. */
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

// Manos fijas para 2 jugadores
const STRONG = [c(1, 'swords'), c(7, 'swords'), c(3, 'coins')]; // tanto 7+1+20 = 28
const WEAK = [c(4, 'cups'), c(5, 'cups'), c(6, 'clubs')]; // tanto 29

describe('handWinner', () => {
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

describe('resolveTrick', () => {
  it('empate entre equipos es parda y abre el primero que tiró la mayor', () => {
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

  it('empate entre compañeros lo gana el equipo', () => {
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

describe('una mano sin cantos', () => {
  it('el que gana dos bazas suma 1', () => {
    let p = gameWith([STRONG, WEAK]);
    p = run(p, play(0, c(1, 'swords')), play(1, c(4, 'cups')));
    expect(p.hand.turn).toBe(0); // abre el que ganó
    p = run(p, play(0, c(7, 'swords')), play(1, c(5, 'cups')));
    expect(p.hand.end).toEqual({ winner: 0, points: 1, reason: 'tricks' });
    expect(p.points).toEqual([1, 0]);
  });

  it('no se puede jugar fuera de turno ni una carta que no tenés', () => {
    const p = gameWith([STRONG, WEAK]);
    expect(applyAction(p, play(1, c(4, 'cups')))).toEqual({ ok: false, error: 'No es tu turno' });
    expect(applyAction(p, play(0, c(4, 'cups')))).toEqual({ ok: false, error: 'No tenés esa carta' });
  });

  it('la siguiente mano rota quién reparte y quién es mano', () => {
    let p = gameWith([STRONG, WEAK]);
    p = run(p, { kind: 'fold', player: 0 }, { kind: 'nextHand' });
    expect(p.hand.number).toBe(2);
    expect(p.hand.lead).toBe(1);
    expect(p.hand.turn).toBe(1);
    expect(p.hand.inHand.every((m) => m.length === 3)).toBe(true);
  });
});

describe('truco', () => {
  it('querido vale 2', () => {
    let p = gameWith([STRONG, WEAK]);
    p = run(p, truco(0), accept(1));
    p = run(p, play(0, c(1, 'swords')), play(1, c(4, 'cups')));
    p = run(p, play(0, c(7, 'swords')), play(1, c(5, 'cups')));
    expect(p.points).toEqual([2, 0]);
  });

  it('no querido da 1 al que cantó y termina la mano', () => {
    let p = gameWith([STRONG, WEAK]);
    p = run(p, truco(0), decline(1));
    expect(p.hand.end?.reason).toBe('declined');
    expect(p.points).toEqual([1, 0]);
  });

  it('retruco como respuesta y vale cuatro no querido da 3', () => {
    let p = gameWith([STRONG, WEAK]);
    p = run(p, truco(0), truco(1)); // retruco
    expect(p.hand.truco.level).toBe(1);
    p = run(p, truco(0)); // vale cuatro
    p = run(p, decline(1));
    expect(p.points).toEqual([3, 0]);
  });

  it('solo puede subir el equipo que quiso', () => {
    let p = gameWith([STRONG, WEAK]);
    p = run(p, truco(0), accept(1), play(0, c(3, 'coins')));
    // Turno de 1, que tiene el quiero: puede cantar retruco
    expect(applyAction(p, truco(1)).ok).toBe(true);
    p = run(p, play(1, c(6, 'clubs')));
    // Ganó 0 la baza y es su turno, pero el quiero lo tiene 1
    expect(applyAction(p, truco(0))).toEqual({ ok: false, error: 'El quiero lo tiene el otro equipo' });
  });

  it('no se puede tirar con un canto pendiente', () => {
    const p = run(gameWith([STRONG, WEAK]), truco(0));
    expect(applyAction(p, play(0, c(1, 'swords')))).toEqual({
      ok: false,
      error: 'Hay un canto esperando respuesta',
    });
  });
});

describe('envido', () => {
  it('querido: gana el tanto más alto', () => {
    let p = gameWith([STRONG, WEAK]);
    p = run(p, envido(0), accept(1));
    expect(p.hand.envido.result).toEqual({ accepted: true, winner: 1, points: 2, tantos: [28, 29] });
    expect(p.points).toEqual([0, 2]);
  });

  it('empate: gana el más mano', () => {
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
    const respondingTeam = chain.length % 2; // responde el que no cantó último
    const q = run(call(gameWith([STRONG, WEAK])), accept(respondingTeam));
    expect(q.hand.envido.result?.points).toBe(ifAccepted);
    const n = run(call(gameWith([STRONG, WEAK])), decline(respondingTeam));
    expect(n.hand.envido.result?.points).toBe(ifDeclined);
  });

  it('falta envido vale lo que le falta al que va ganando', () => {
    let p = gameWith([STRONG, WEAK], { pointsToWin: 18 });
    p.points = [10, 4];
    p = run(p, envido(0, 'faltaEnvido'), accept(1));
    expect(p.hand.envido.result?.points).toBe(8);
    expect(p.points).toEqual([10, 12]);
  });

  it('solo en la primera baza y antes de tirar', () => {
    let p = gameWith([STRONG, WEAK]);
    p = run(p, play(0, c(3, 'coins')));
    expect(applyAction(p, envido(1)).ok).toBe(true);
    p = run(p, play(1, c(6, 'clubs')));
    expect(applyAction(p, envido(0)).ok).toBe(false);
  });

  it('el envido está primero', () => {
    let p = gameWith([STRONG, WEAK]);
    p = run(p, truco(0), envido(1), accept(0));
    expect(p.hand.envido.result?.winner).toBe(1);
    // El truco sigue esperando respuesta
    expect(p.hand.truco.pending?.level).toBe(1);
    p = run(p, accept(1));
    expect(p.hand.truco.level).toBe(1);
  });

  it('después de querer el truco ya no hay envido', () => {
    const p = run(gameWith([STRONG, WEAK]), truco(0), accept(1));
    expect(applyAction(p, envido(0)).ok).toBe(false);
  });
});

describe('sin sotas', () => {
  it('se reparte de un mazo sin los 10', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const p = createGame({ numPlayers: 4, pointsToWin: 30, noSotas: true }, ['A', 'B', 'C', 'D'], seed);
      expect(p.hand.dealt.flat().some((x) => x.number === 10)).toBe(false);
    }
  });
});

describe('mazo y fin de partida', () => {
  it('irse al mazo da al rival lo que vale la mano', () => {
    let p = gameWith([STRONG, WEAK]);
    p = run(p, truco(0), accept(1), { kind: 'fold', player: 0 });
    expect(p.points).toEqual([0, 2]);
  });

  it('la partida termina al llegar a los puntos', () => {
    let p = gameWith([STRONG, WEAK], { pointsToWin: 18 });
    p.points = [17, 0];
    p = run(p, truco(0), decline(1));
    expect(p.winner).toBe(0);
    expect(applyAction(p, { kind: 'nextHand' }).ok).toBe(false);
  });

  it('si el envido gana la partida, la mano termina', () => {
    let p = gameWith([STRONG, WEAK], { pointsToWin: 18 });
    p.points = [0, 16];
    p = run(p, envido(0), accept(1));
    expect(p.winner).toBe(1);
    expect(p.hand.end?.reason).toBe('gameOver');
  });
});

describe('cuatro jugadores', () => {
  const hands = [
    [c(1, 'swords'), c(4, 'coins'), c(5, 'coins')],
    [c(3, 'cups'), c(4, 'cups'), c(5, 'cups')],
    [c(2, 'coins'), c(6, 'coins'), c(6, 'cups')],
    [c(1, 'clubs'), c(4, 'clubs'), c(5, 'clubs')],
  ];

  it('juegan en orden y gana el equipo del que tiró la más alta', () => {
    let p = gameWith(hands);
    p = run(p, play(0, c(4, 'coins')), play(1, c(3, 'cups')), play(2, c(2, 'coins')), play(3, c(4, 'clubs')));
    expect(p.hand.tricks[0]!.result).toBe(1);
    expect(p.hand.turn).toBe(1);
  });

  it('cualquiera del equipo rival puede responder', () => {
    const p = run(gameWith(hands), truco(0));
    expect(applyAction(p, accept(3)).ok).toBe(true);
    expect(applyAction(p, accept(2)).ok).toBe(false);
  });
});

describe('acciones mal formadas (llegan de la red)', () => {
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

describe('vista', () => {
  it('no muestra las cartas de los demás', () => {
    const p = gameWith([STRONG, WEAK]);
    const v = viewFor(p, 1);
    expect(v.myCards).toEqual(WEAK);
    expect(JSON.stringify(v)).not.toContain('"espada"');
    expect(v.players[0]!.cardsInHand).toBe(3);
  });

  it('muestra qué puede hacer cada uno', () => {
    const p = gameWith([STRONG, WEAK]);
    expect(viewFor(p, 0).actions).toMatchObject({
      playCard: true,
      truco: 1,
      envido: ['envido', 'realEnvido', 'faltaEnvido'],
      respond: false,
    });
    expect(viewFor(p, 1).actions.playCard).toBe(false);
  });

  it('la pantalla compartida no tiene mano ni acciones', () => {
    const v = viewFor(gameWith([STRONG, WEAK]), null);
    expect(v.myCards).toEqual([]);
    expect(v.actions.playCard).toBe(false);
  });
});

describe('modo a viva voz', () => {
  const voz = (pointsToWin: 18 | 24 | 30 = 30) => gameWith([STRONG, WEAK], { callMode: 'voice', pointsToWin: pointsToWin });
  /** Anota la mano para un equipo y, si hubo, el envido para otro. */
  const recordScore = (player: number, hand: [0 | 1, number], envido: [0 | 1, number] | null = null): Action => {
    const truco: [number, number] = [0, 0];
    truco[hand[0]] = hand[1];
    const env: [number, number] = [0, 0];
    if (envido) env[envido[0]] = envido[1];
    return { kind: 'recordScore', player: player, scoreEntry: { truco, envido: env, flor: [0, 0] } };
  };

  it('no hay botones de canto', () => {
    const p = voz();
    expect(applyAction(p, truco(0))).toEqual({ ok: false, error: 'En esta mesa los cantos son a viva voz' });
    expect(viewFor(p, 0).actions).toMatchObject({ truco: null, envido: [], closeHand: true, fold: true, recordScore: false });
    expect(viewFor(p, 1).actions.fold).toBe(true);
  });

  it('al terminar las bazas no suma solo: espera que se anote', () => {
    let p = voz();
    p = run(p, play(0, c(1, 'swords')), play(1, c(4, 'cups')), play(0, c(7, 'swords')), play(1, c(5, 'cups')));
    expect(p.hand.toScore).toEqual({ reason: 'tricks', suggestedWinner: 0, player: null });
    expect(p.hand.end).toBeNull();
    expect(p.points).toEqual([0, 0]);
    expect(applyAction(p, { kind: 'nextHand' }).ok).toBe(false);
    // La vista muestra los tantos para ayudar con el envido
    expect(viewFor(p, 1).hand.tantos).toEqual([28, 29]);
  });

  it('anotar suma mano y envido, y se puede corregir antes de la mano siguiente', () => {
    let p = run(voz(), { kind: 'closeHand', player: 1 });
    expect(applyAction(p, play(0, c(1, 'swords'))).ok).toBe(false);
    p = run(p, recordScore(1, [0, 2], [1, 2]));
    expect(p.points).toEqual([2, 2]);
    expect(p.hand.end?.reason).toBe('scored');
    p = run(p, recordScore(0, [0, 3], null)); // corrección
    expect(p.points).toEqual([3, 0]);
    p = run(p, { kind: 'nextHand' });
    expect(p.hand.scoreEntry).toBeNull();
    expect(applyAction(p, recordScore(0, [0, 1])).ok).toBe(false);
  });

  it('valida lo que se anota', () => {
    const p = run(voz(18), { kind: 'closeHand', player: 0 });
    expect(applyAction(p, recordScore(0, [0, 5])).ok).toBe(false);
    expect(applyAction(p, recordScore(0, [0, 1], [1, 19]))).toEqual({ ok: false, error: 'Los puntos del envido van de 0 a 18' });
    const both = { kind: 'recordScore', player: 0, scoreEntry: { truco: [1, 2], envido: [0, 0], flor: [0, 0] } } as Action;
    expect(applyAction(p, both)).toEqual({ ok: false, error: 'La mano la gana un solo equipo' });
    const withFlor = { kind: 'recordScore', player: 0, scoreEntry: { truco: [1, 0], envido: [0, 0], flor: [3, 0] } } as Action;
    expect(applyAction(p, withFlor)).toEqual({ ok: false, error: 'En esta mesa no se juega con flor' });
  });

  it('gana quien llega primero, contando el envido antes que la mano', () => {
    let p = voz(18);
    p.points = [16, 17];
    p = run(p, { kind: 'closeHand', player: 0 }, recordScore(0, [1, 1], [0, 2]));
    expect(p.winner).toBe(0); // el envido lleva al equipo 0 a 18 antes que la mano al 1
  });

  it('irse al mazo cierra la mano y sugiere ganador al rival, en cualquier momento', () => {
    const p = run(voz(), { kind: 'fold', player: 1 }); // no es su turno
    expect(p.hand.toScore).toEqual({ reason: 'fold', suggestedWinner: 0, player: 1 });
    expect(p.points).toEqual([0, 0]);
  });

  it('con flor en la mesa, la flor se anota aparte y cuenta antes que la mano', () => {
    let p = gameWith([STRONG, WEAK], { callMode: 'voice', flor: true, pointsToWin: 18 });
    p.points = [15, 17];
    p = run(p, { kind: 'closeHand', player: 0 });
    p = run(p, { kind: 'recordScore', player: 0, scoreEntry: { truco: [0, 1], envido: [0, 0], flor: [3, 0] } });
    expect(p.points).toEqual([18, 18]);
    expect(p.winner).toBe(0);
  });

  it('en el modo con botones no se anota', () => {
    const p = gameWith([STRONG, WEAK]);
    expect(applyAction(p, { kind: 'closeHand', player: 0 }).ok).toBe(false);
  });
});

describe('flor', () => {
  const FLOR_SWORDS = [c(7, 'swords'), c(6, 'swords'), c(1, 'swords')]; // 34
  const FLOR_CUPS = [c(5, 'cups'), c(4, 'cups'), c(12, 'cups')]; // 29
  const NOTHING = [c(4, 'coins'), c(5, 'clubs'), c(6, 'cups')];
  const flor = (player: number, call: 'flor' | 'contraflor' | 'contraflorAlResto' = 'flor'): Action => ({
    kind: 'callFlor',
    player: player,
    call: call,
  });
  const withFlor = (hands: Card[][]) => gameWith(hands, { flor: true });

  it('solo en mesas con flor y si la tenés', () => {
    expect(applyAction(gameWith([FLOR_SWORDS, NOTHING]), flor(0))).toEqual({ ok: false, error: 'En esta mesa no se juega con flor' });
    expect(applyAction(withFlor([NOTHING, FLOR_SWORDS]), flor(0))).toEqual({ ok: false, error: 'No tenés flor' });
  });

  it('si el rival no tiene flor, suma 3 sin respuesta', () => {
    const p = run(withFlor([FLOR_SWORDS, NOTHING]), flor(0));
    expect(p.points).toEqual([3, 0]);
    expect(p.hand.flor.result).toMatchObject({ winner: 0, points: 3 });
    expect(applyAction(p, envido(1)).ok).toBe(false);
  });

  it('con flor no se canta envido, y la flor anula el envido cantado', () => {
    expect(applyAction(withFlor([FLOR_SWORDS, NOTHING]), envido(0))).toEqual({ ok: false, error: 'Con flor no se canta envido' });
    let p = withFlor([NOTHING, FLOR_SWORDS]);
    p = run(p, envido(0), flor(1));
    expect(p.hand.envido.pending).toBeNull();
    expect(p.points).toEqual([0, 3]);
  });

  it('ante flor con flor: achicarse da 4 al que cantó', () => {
    let p = withFlor([FLOR_CUPS, FLOR_SWORDS]);
    p = run(p, flor(0));
    expect(applyAction(p, accept(1)).ok).toBe(false);
    p = run(p, decline(1));
    expect(p.points).toEqual([4, 0]);
  });

  it('contraflor querida: gana la flor más alta y vale 6', () => {
    const p = run(withFlor([FLOR_CUPS, FLOR_SWORDS]), flor(0), flor(1, 'contraflor'), accept(0));
    expect(p.hand.flor.result).toMatchObject({ accepted: true, winner: 1, points: 6, tantos: [29, 34] });
    expect(p.points).toEqual([0, 6]);
  });

  it('contraflor al resto vale la falta', () => {
    let p = withFlor([FLOR_SWORDS, FLOR_CUPS]);
    p.points = [20, 10];
    p = run(p, flor(0), flor(1, 'contraflorAlResto'), accept(0));
    expect(p.hand.flor.result?.points).toBe(10);
    expect(p.winner).toBe(0);
  });

  it('la flor pendiente se responde antes de seguir', () => {
    const p = run(withFlor([FLOR_CUPS, FLOR_SWORDS]), flor(0));
    expect(applyAction(p, play(0, c(5, 'cups'))).ok).toBe(false);
    expect(applyAction(p, truco(1)).ok).toBe(false);
  });
});

describe('seis jugadores (redondo)', () => {
  const hands = [
    [c(1, 'swords'), c(4, 'coins'), c(5, 'coins')],
    [c(3, 'clubs'), c(4, 'clubs'), c(5, 'clubs')],
    [c(6, 'coins'), c(6, 'cups'), c(7, 'cups')],
    [c(12, 'coins'), c(11, 'coins'), c(10, 'cups')],
    [c(4, 'cups'), c(5, 'cups'), c(6, 'clubs')],
    [c(2, 'swords'), c(12, 'cups'), c(11, 'cups')],
  ];

  it('tres contra tres, alternados, y la baza la gana el equipo de la carta más alta', () => {
    let p = gameWith(hands);
    expect(viewFor(p, 0).players.map((j) => j.team)).toEqual([0, 1, 0, 1, 0, 1]);
    p = run(p, ...hands.map((m, i) => play(i, m[0]!)));
    expect(p.hand.tricks[0]!.result).toBe(0);
    expect(p.hand.turn).toBe(0);
  });

  it('el envido lo gana el tanto más alto de los seis', () => {
    const p = run(gameWith(hands), envido(0), accept(1));
    expect(p.hand.envido.result).toMatchObject({ winner: 0, points: 2, tantos: [29, 29, 33, 20, 29, 20] });
  });

  it('se reparte a los seis, también sin sotas', () => {
    const p = createGame({ numPlayers: 6, pointsToWin: 30, noSotas: true }, ['A', 'B', 'C', 'D', 'E', 'F'], 7);
    const all = p.hand.dealt.flat();
    expect(all).toHaveLength(18);
    expect(new Set(all.map((x) => `${x.number}-${x.suit}`)).size).toBe(18);
  });
});

describe('pica-pica', () => {
  const names = ['A', 'B', 'C', 'D', 'E', 'F'];
  const config: Config = { numPlayers: 6, pointsToWin: 30, callMode: 'buttons', picaPica: { from: 5, to: 20 } };

  /** Termina la mano redonda con un no quiero y pasa a la siguiente. */
  function finishRoundHand(p: Game): Game {
    const who = p.hand.turn;
    p = run(p, truco(who), decline((who + 1) % 6));
    return run(p, { kind: 'nextHand' });
  }

  it('fuera del rango se juega siempre redondo', () => {
    let p = createGame(config, names, 3);
    p = finishRoundHand(p);
    expect(p.hand.duels).toBeNull();
  });

  it('dentro del rango se alterna: una redonda y una de pica-pica con tres duelos de enfrentados', () => {
    let p = createGame(config, names, 3);
    p.points = [6, 2];
    p = finishRoundHand(p);
    expect(p.hand.duels?.map((d) => d.seats)).toEqual([[0, 3], [4, 1], [2, 5]]);
    // Cada duelo tiene las cartas repartidas a esos asientos
    expect(p.hand.duels![0]!.game.hand.dealt).toEqual([p.hand.dealt[0], p.hand.dealt[3]]);
    // La vista de cada uno es su duelo
    const v = viewFor(p, 4);
    expect(v.players.map((j) => j.name)).toEqual(['E', 'B']);
    expect(v.pica?.seats).toEqual([4, 1]);
  });

  it('cada duelo suma a su equipo y la mano termina cuando terminan los tres', () => {
    let p = createGame(config, names, 3);
    p.points = [6, 2];
    p = finishRoundHand(p);
    const before = [...p.points];
    // En cada duelo, el que tiene el turno canta truco y el rival no quiere
    for (const d of p.hand.duels!) {
      const local = d.game.hand.turn;
      const seat = d.seats[local]!;
      const rival = d.seats[1 - local]!;
      expect(applyAction(p, { kind: 'nextHand' }).ok).toBe(false);
      p = run(p, truco(seat), decline(rival));
    }
    expect(p.points[0] + p.points[1]).toBe(before[0]! + before[1]! + 3);
    expect(p.hand.end?.reason).toBe('picaPica');
    // Después del pica-pica vuelve una redonda
    p = run(p, { kind: 'nextHand' });
    expect(p.hand.duels).toBeNull();
  });

  it('no se puede jugar en el duelo de otro', () => {
    let p = createGame(config, names, 3);
    p.points = [6, 2];
    p = finishRoundHand(p);
    const d = p.hand.duels![0]!;
    const local = d.game.hand.turn;
    // El rival de este duelo no puede tirar fuera de turno, y su acción se valida en su duelo
    expect(applyAction(p, truco(d.seats[1 - local]!)).ok).toBe(false);
  });

  it('sin pica-pica configurado, nunca se pica', () => {
    let p = createGame({ ...config, picaPica: null }, names, 3);
    p.points = [6, 2];
    p = finishRoundHand(p);
    expect(p.hand.duels).toBeNull();
  });
});
