import { describe, expect, it } from 'vitest';
import type { Carta, Numero, Palo } from './cartas.ts';
import {
  type Accion,
  type Config,
  type Partida,
  aplicar,
  crearPartida,
  ganadorMano,
  resolverBaza,
} from './partida.ts';
import { vistaDe } from './vista.ts';

const c = (numero: Numero, palo: Palo): Carta => ({ numero, palo });

/** Partida con cartas elegidas a mano. El asiento 0 es mano. */
function partidaCon(manos: Carta[][], config: Partial<Config> = {}): Partida {
  const cfg: Config = { numPlayers: manos.length as 2 | 4 | 6, puntosParaGanar: 30, ...config };
  const p = crearPartida(cfg, manos.map((_, i) => `J${i}`), 1);
  p.mano.repartidas = manos.map((m) => [...m]);
  p.mano.enMano = manos.map((m) => [...m]);
  return p;
}

/** Aplica acciones en orden; falla el test si alguna no vale. */
function jugar(p: Partida, ...acciones: Accion[]): Partida {
  for (const a of acciones) {
    const r = aplicar(p, a);
    if (!r.ok) throw new Error(`${JSON.stringify(a)}: ${r.error}`);
    p = r.partida;
  }
  return p;
}

const play = (jugador: number, carta: Carta): Accion => ({ tipo: 'jugarCarta', jugador, carta });
const quiero = (jugador: number): Accion => ({ tipo: 'responder', jugador, quiero: true });
const noQuiero = (jugador: number): Accion => ({ tipo: 'responder', jugador, quiero: false });
const truco = (jugador: number): Accion => ({ tipo: 'cantarTruco', jugador });
const envido = (jugador: number, canto: 'envido' | 'realEnvido' | 'faltaEnvido' = 'envido'): Accion => ({
  tipo: 'cantarEnvido',
  jugador,
  canto,
});

// Manos fijas para 2 jugadores
const FUERTE = [c(1, 'espada'), c(7, 'espada'), c(3, 'oro')]; // tanto 7+1+20 = 28
const DEBIL = [c(4, 'copa'), c(5, 'copa'), c(6, 'basto')]; // tanto 29

describe('ganadorMano', () => {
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
  ] as const)('%j → %s', (bazas, esperado) => {
    expect(ganadorMano([...bazas], 1)).toBe(esperado);
  });
});

describe('resolverBaza', () => {
  it('empate entre equipos es parda y abre el primero que tiró la mayor', () => {
    const r = resolverBaza({
      jugadas: [
        { jugador: 1, carta: c(3, 'oro') },
        { jugador: 2, carta: c(4, 'oro') },
        { jugador: 3, carta: c(5, 'oro') },
        { jugador: 0, carta: c(3, 'copa') },
      ],
      resultado: null,
    });
    expect(r).toEqual({ resultado: 'parda', abre: 1 });
  });

  it('empate entre compañeros lo gana el equipo', () => {
    const r = resolverBaza({
      jugadas: [
        { jugador: 0, carta: c(3, 'oro') },
        { jugador: 1, carta: c(4, 'oro') },
        { jugador: 2, carta: c(3, 'copa') },
        { jugador: 3, carta: c(5, 'oro') },
      ],
      resultado: null,
    });
    expect(r).toEqual({ resultado: 0, abre: 0 });
  });
});

describe('una mano sin cantos', () => {
  it('el que gana dos bazas suma 1', () => {
    let p = partidaCon([FUERTE, DEBIL]);
    p = jugar(p, play(0, c(1, 'espada')), play(1, c(4, 'copa')));
    expect(p.mano.turno).toBe(0); // abre el que ganó
    p = jugar(p, play(0, c(7, 'espada')), play(1, c(5, 'copa')));
    expect(p.mano.fin).toEqual({ ganador: 0, puntos: 1, motivo: 'bazas' });
    expect(p.puntos).toEqual([1, 0]);
  });

  it('no se puede jugar fuera de turno ni una carta que no tenés', () => {
    const p = partidaCon([FUERTE, DEBIL]);
    expect(aplicar(p, play(1, c(4, 'copa')))).toEqual({ ok: false, error: 'No es tu turno' });
    expect(aplicar(p, play(0, c(4, 'copa')))).toEqual({ ok: false, error: 'No tenés esa carta' });
  });

  it('la siguiente mano rota quién reparte y quién es mano', () => {
    let p = partidaCon([FUERTE, DEBIL]);
    p = jugar(p, { tipo: 'irseAlMazo', jugador: 0 }, { tipo: 'siguienteMano' });
    expect(p.mano.numero).toBe(2);
    expect(p.mano.lead).toBe(1);
    expect(p.mano.turno).toBe(1);
    expect(p.mano.enMano.every((m) => m.length === 3)).toBe(true);
  });
});

describe('truco', () => {
  it('querido vale 2', () => {
    let p = partidaCon([FUERTE, DEBIL]);
    p = jugar(p, truco(0), quiero(1));
    p = jugar(p, play(0, c(1, 'espada')), play(1, c(4, 'copa')));
    p = jugar(p, play(0, c(7, 'espada')), play(1, c(5, 'copa')));
    expect(p.puntos).toEqual([2, 0]);
  });

  it('no querido da 1 al que cantó y termina la mano', () => {
    let p = partidaCon([FUERTE, DEBIL]);
    p = jugar(p, truco(0), noQuiero(1));
    expect(p.mano.fin?.motivo).toBe('noQuiero');
    expect(p.puntos).toEqual([1, 0]);
  });

  it('retruco como respuesta y vale cuatro no querido da 3', () => {
    let p = partidaCon([FUERTE, DEBIL]);
    p = jugar(p, truco(0), truco(1)); // retruco
    expect(p.mano.truco.nivel).toBe(1);
    p = jugar(p, truco(0)); // vale cuatro
    p = jugar(p, noQuiero(1));
    expect(p.puntos).toEqual([3, 0]);
  });

  it('solo puede subir el equipo que quiso', () => {
    let p = partidaCon([FUERTE, DEBIL]);
    p = jugar(p, truco(0), quiero(1), play(0, c(3, 'oro')));
    // Turno de 1, que tiene el quiero: puede cantar retruco
    expect(aplicar(p, truco(1)).ok).toBe(true);
    p = jugar(p, play(1, c(6, 'basto')));
    // Ganó 0 la baza y es su turno, pero el quiero lo tiene 1
    expect(aplicar(p, truco(0))).toEqual({ ok: false, error: 'El quiero lo tiene el otro equipo' });
  });

  it('no se puede tirar con un canto pendiente', () => {
    const p = jugar(partidaCon([FUERTE, DEBIL]), truco(0));
    expect(aplicar(p, play(0, c(1, 'espada')))).toEqual({
      ok: false,
      error: 'Hay un canto esperando respuesta',
    });
  });
});

describe('envido', () => {
  it('querido: gana el tanto más alto', () => {
    let p = partidaCon([FUERTE, DEBIL]);
    p = jugar(p, envido(0), quiero(1));
    expect(p.mano.envido.resultado).toEqual({ querido: true, ganador: 1, puntos: 2, tantos: [28, 29] });
    expect(p.puntos).toEqual([0, 2]);
  });

  it('empate: gana el más mano', () => {
    let p = partidaCon([
      [c(7, 'oro'), c(6, 'oro'), c(4, 'basto')], // 33, mano
      [c(7, 'copa'), c(6, 'copa'), c(4, 'espada')], // 33
    ]);
    p = jugar(p, envido(1 - 1), quiero(1));
    expect(p.mano.envido.resultado?.ganador).toBe(0);
  });

  it.each([
    [['envido'], 2, 1],
    [['envido', 'envido'], 4, 2],
    [['realEnvido'], 3, 1],
    [['envido', 'realEnvido'], 5, 2],
    [['envido', 'envido', 'realEnvido'], 7, 4],
  ] as const)('cadena %j vale %i querida y %i no querida', (cadena, siQuiere, siNo) => {
    const cantar = (p: Partida) =>
      cadena.reduce((acc, canto, i) => jugar(acc, envido(i % 2, canto)), p);
    const respondeEquipo = cadena.length % 2; // responde el que no cantó último
    const q = jugar(cantar(partidaCon([FUERTE, DEBIL])), quiero(respondeEquipo));
    expect(q.mano.envido.resultado?.puntos).toBe(siQuiere);
    const n = jugar(cantar(partidaCon([FUERTE, DEBIL])), noQuiero(respondeEquipo));
    expect(n.mano.envido.resultado?.puntos).toBe(siNo);
  });

  it('falta envido vale lo que le falta al que va ganando', () => {
    let p = partidaCon([FUERTE, DEBIL], { puntosParaGanar: 18 });
    p.puntos = [10, 4];
    p = jugar(p, envido(0, 'faltaEnvido'), quiero(1));
    expect(p.mano.envido.resultado?.puntos).toBe(8);
    expect(p.puntos).toEqual([10, 12]);
  });

  it('solo en la primera baza y antes de tirar', () => {
    let p = partidaCon([FUERTE, DEBIL]);
    p = jugar(p, play(0, c(3, 'oro')));
    expect(aplicar(p, envido(1)).ok).toBe(true);
    p = jugar(p, play(1, c(6, 'basto')));
    expect(aplicar(p, envido(0)).ok).toBe(false);
  });

  it('el envido está primero', () => {
    let p = partidaCon([FUERTE, DEBIL]);
    p = jugar(p, truco(0), envido(1), quiero(0));
    expect(p.mano.envido.resultado?.ganador).toBe(1);
    // El truco sigue esperando respuesta
    expect(p.mano.truco.pendiente?.nivel).toBe(1);
    p = jugar(p, quiero(1));
    expect(p.mano.truco.nivel).toBe(1);
  });

  it('después de querer el truco ya no hay envido', () => {
    const p = jugar(partidaCon([FUERTE, DEBIL]), truco(0), quiero(1));
    expect(aplicar(p, envido(0)).ok).toBe(false);
  });
});

describe('sin sotas', () => {
  it('se reparte de un mazo sin los 10', () => {
    for (let semilla = 1; semilla <= 30; semilla++) {
      const p = crearPartida({ numPlayers: 4, puntosParaGanar: 30, sinSotas: true }, ['A', 'B', 'C', 'D'], semilla);
      expect(p.mano.repartidas.flat().some((x) => x.numero === 10)).toBe(false);
    }
  });
});

describe('mazo y fin de partida', () => {
  it('irse al mazo da al rival lo que vale la mano', () => {
    let p = partidaCon([FUERTE, DEBIL]);
    p = jugar(p, truco(0), quiero(1), { tipo: 'irseAlMazo', jugador: 0 });
    expect(p.puntos).toEqual([0, 2]);
  });

  it('la partida termina al llegar a los puntos', () => {
    let p = partidaCon([FUERTE, DEBIL], { puntosParaGanar: 18 });
    p.puntos = [17, 0];
    p = jugar(p, truco(0), noQuiero(1));
    expect(p.ganador).toBe(0);
    expect(aplicar(p, { tipo: 'siguienteMano' }).ok).toBe(false);
  });

  it('si el envido gana la partida, la mano termina', () => {
    let p = partidaCon([FUERTE, DEBIL], { puntosParaGanar: 18 });
    p.puntos = [0, 16];
    p = jugar(p, envido(0), quiero(1));
    expect(p.ganador).toBe(1);
    expect(p.mano.fin?.motivo).toBe('finPartida');
  });
});

describe('cuatro jugadores', () => {
  const manos = [
    [c(1, 'espada'), c(4, 'oro'), c(5, 'oro')],
    [c(3, 'copa'), c(4, 'copa'), c(5, 'copa')],
    [c(2, 'oro'), c(6, 'oro'), c(6, 'copa')],
    [c(1, 'basto'), c(4, 'basto'), c(5, 'basto')],
  ];

  it('juegan en orden y gana el equipo del que tiró la más alta', () => {
    let p = partidaCon(manos);
    p = jugar(p, play(0, c(4, 'oro')), play(1, c(3, 'copa')), play(2, c(2, 'oro')), play(3, c(4, 'basto')));
    expect(p.mano.bazas[0]!.resultado).toBe(1);
    expect(p.mano.turno).toBe(1);
  });

  it('cualquiera del equipo rival puede responder', () => {
    const p = jugar(partidaCon(manos), truco(0));
    expect(aplicar(p, quiero(3)).ok).toBe(true);
    expect(aplicar(p, quiero(2)).ok).toBe(false);
  });
});

describe('acciones mal formadas (llegan de la red)', () => {
  it.each([
    [{ tipo: 'jugarCarta', jugador: 0 }, 'Carta inválida'],
    [{ tipo: 'cantarEnvido', jugador: 0, canto: 'flor' }, 'Canto inválido'],
    [{ tipo: 'responder', jugador: 1 }, 'Respuesta inválida'],
    [{ tipo: 'hacerTrampa', jugador: 0 }, 'Acción desconocida'],
    [{ tipo: 'irseAlMazo', jugador: 7 }, 'Jugador inválido'],
  ])('%j → %s', (accion, error) => {
    expect(aplicar(partidaCon([FUERTE, DEBIL]), accion as unknown as Accion)).toEqual({ ok: false, error });
  });
});

describe('vista', () => {
  it('no muestra las cartas de los demás', () => {
    const p = partidaCon([FUERTE, DEBIL]);
    const v = vistaDe(p, 1);
    expect(v.miMano).toEqual(DEBIL);
    expect(JSON.stringify(v)).not.toContain('"espada"');
    expect(v.jugadores[0]!.cartasEnMano).toBe(3);
  });

  it('muestra qué puede hacer cada uno', () => {
    const p = partidaCon([FUERTE, DEBIL]);
    expect(vistaDe(p, 0).acciones).toMatchObject({
      jugarCarta: true,
      truco: 1,
      envido: ['envido', 'realEnvido', 'faltaEnvido'],
      responder: false,
    });
    expect(vistaDe(p, 1).acciones.jugarCarta).toBe(false);
  });

  it('la pantalla compartida no tiene mano ni acciones', () => {
    const v = vistaDe(partidaCon([FUERTE, DEBIL]), null);
    expect(v.miMano).toEqual([]);
    expect(v.acciones.jugarCarta).toBe(false);
  });
});

describe('modo a viva voz', () => {
  const voz = (puntosParaGanar: 18 | 24 | 30 = 30) => partidaCon([FUERTE, DEBIL], { cantos: 'voz', puntosParaGanar });
  /** Anota la mano para un equipo y, si hubo, el envido para otro. */
  const anotar = (jugador: number, mano: [0 | 1, number], envido: [0 | 1, number] | null = null): Accion => {
    const truco: [number, number] = [0, 0];
    truco[mano[0]] = mano[1];
    const env: [number, number] = [0, 0];
    if (envido) env[envido[0]] = envido[1];
    return { tipo: 'anotar', jugador, anotacion: { truco, envido: env, flor: [0, 0] } };
  };

  it('no hay botones de canto', () => {
    const p = voz();
    expect(aplicar(p, truco(0))).toEqual({ ok: false, error: 'En esta mesa los cantos son a viva voz' });
    expect(vistaDe(p, 0).acciones).toMatchObject({ truco: null, envido: [], cerrarMano: true, irseAlMazo: true, anotar: false });
    expect(vistaDe(p, 1).acciones.irseAlMazo).toBe(true);
  });

  it('al terminar las bazas no suma solo: espera que se anote', () => {
    let p = voz();
    p = jugar(p, play(0, c(1, 'espada')), play(1, c(4, 'copa')), play(0, c(7, 'espada')), play(1, c(5, 'copa')));
    expect(p.mano.aAnotar).toEqual({ motivo: 'bazas', ganadorSugerido: 0, jugador: null });
    expect(p.mano.fin).toBeNull();
    expect(p.puntos).toEqual([0, 0]);
    expect(aplicar(p, { tipo: 'siguienteMano' }).ok).toBe(false);
    // La vista muestra los tantos para ayudar con el envido
    expect(vistaDe(p, 1).mano.tantos).toEqual([28, 29]);
  });

  it('anotar suma mano y envido, y se puede corregir antes de la mano siguiente', () => {
    let p = jugar(voz(), { tipo: 'cerrarMano', jugador: 1 });
    expect(aplicar(p, play(0, c(1, 'espada'))).ok).toBe(false);
    p = jugar(p, anotar(1, [0, 2], [1, 2]));
    expect(p.puntos).toEqual([2, 2]);
    expect(p.mano.fin?.motivo).toBe('anotado');
    p = jugar(p, anotar(0, [0, 3], null)); // corrección
    expect(p.puntos).toEqual([3, 0]);
    p = jugar(p, { tipo: 'siguienteMano' });
    expect(p.mano.anotacion).toBeNull();
    expect(aplicar(p, anotar(0, [0, 1])).ok).toBe(false);
  });

  it('valida lo que se anota', () => {
    const p = jugar(voz(18), { tipo: 'cerrarMano', jugador: 0 });
    expect(aplicar(p, anotar(0, [0, 5])).ok).toBe(false);
    expect(aplicar(p, anotar(0, [0, 1], [1, 19]))).toEqual({ ok: false, error: 'Los puntos del envido van de 0 a 18' });
    const ambos = { tipo: 'anotar', jugador: 0, anotacion: { truco: [1, 2], envido: [0, 0], flor: [0, 0] } } as Accion;
    expect(aplicar(p, ambos)).toEqual({ ok: false, error: 'La mano la gana un solo equipo' });
    const conFlor = { tipo: 'anotar', jugador: 0, anotacion: { truco: [1, 0], envido: [0, 0], flor: [3, 0] } } as Accion;
    expect(aplicar(p, conFlor)).toEqual({ ok: false, error: 'En esta mesa no se juega con flor' });
  });

  it('gana quien llega primero, contando el envido antes que la mano', () => {
    let p = voz(18);
    p.puntos = [16, 17];
    p = jugar(p, { tipo: 'cerrarMano', jugador: 0 }, anotar(0, [1, 1], [0, 2]));
    expect(p.ganador).toBe(0); // el envido lleva al equipo 0 a 18 antes que la mano al 1
  });

  it('irse al mazo cierra la mano y sugiere ganador al rival, en cualquier momento', () => {
    const p = jugar(voz(), { tipo: 'irseAlMazo', jugador: 1 }); // no es su turno
    expect(p.mano.aAnotar).toEqual({ motivo: 'mazo', ganadorSugerido: 0, jugador: 1 });
    expect(p.puntos).toEqual([0, 0]);
  });

  it('con flor en la mesa, la flor se anota aparte y cuenta antes que la mano', () => {
    let p = partidaCon([FUERTE, DEBIL], { cantos: 'voz', flor: true, puntosParaGanar: 18 });
    p.puntos = [15, 17];
    p = jugar(p, { tipo: 'cerrarMano', jugador: 0 });
    p = jugar(p, { tipo: 'anotar', jugador: 0, anotacion: { truco: [0, 1], envido: [0, 0], flor: [3, 0] } });
    expect(p.puntos).toEqual([18, 18]);
    expect(p.ganador).toBe(0);
  });

  it('en el modo con botones no se anota', () => {
    const p = partidaCon([FUERTE, DEBIL]);
    expect(aplicar(p, { tipo: 'cerrarMano', jugador: 0 }).ok).toBe(false);
  });
});

describe('flor', () => {
  const FLOR_ESPADA = [c(7, 'espada'), c(6, 'espada'), c(1, 'espada')]; // 34
  const FLOR_COPA = [c(5, 'copa'), c(4, 'copa'), c(12, 'copa')]; // 29
  const NADA = [c(4, 'oro'), c(5, 'basto'), c(6, 'copa')];
  const flor = (jugador: number, canto: 'flor' | 'contraflor' | 'contraflorAlResto' = 'flor'): Accion => ({
    tipo: 'cantarFlor',
    jugador,
    canto,
  });
  const conFlor = (manos: Carta[][]) => partidaCon(manos, { flor: true });

  it('solo en mesas con flor y si la tenés', () => {
    expect(aplicar(partidaCon([FLOR_ESPADA, NADA]), flor(0))).toEqual({ ok: false, error: 'En esta mesa no se juega con flor' });
    expect(aplicar(conFlor([NADA, FLOR_ESPADA]), flor(0))).toEqual({ ok: false, error: 'No tenés flor' });
  });

  it('si el rival no tiene flor, suma 3 sin respuesta', () => {
    const p = jugar(conFlor([FLOR_ESPADA, NADA]), flor(0));
    expect(p.puntos).toEqual([3, 0]);
    expect(p.mano.flor.resultado).toMatchObject({ ganador: 0, puntos: 3 });
    expect(aplicar(p, envido(1)).ok).toBe(false);
  });

  it('con flor no se canta envido, y la flor anula el envido cantado', () => {
    expect(aplicar(conFlor([FLOR_ESPADA, NADA]), envido(0))).toEqual({ ok: false, error: 'Con flor no se canta envido' });
    let p = conFlor([NADA, FLOR_ESPADA]);
    p = jugar(p, envido(0), flor(1));
    expect(p.mano.envido.pendiente).toBeNull();
    expect(p.puntos).toEqual([0, 3]);
  });

  it('ante flor con flor: achicarse da 4 al que cantó', () => {
    let p = conFlor([FLOR_COPA, FLOR_ESPADA]);
    p = jugar(p, flor(0));
    expect(aplicar(p, quiero(1)).ok).toBe(false);
    p = jugar(p, noQuiero(1));
    expect(p.puntos).toEqual([4, 0]);
  });

  it('contraflor querida: gana la flor más alta y vale 6', () => {
    const p = jugar(conFlor([FLOR_COPA, FLOR_ESPADA]), flor(0), flor(1, 'contraflor'), quiero(0));
    expect(p.mano.flor.resultado).toMatchObject({ querido: true, ganador: 1, puntos: 6, tantos: [29, 34] });
    expect(p.puntos).toEqual([0, 6]);
  });

  it('contraflor al resto vale la falta', () => {
    let p = conFlor([FLOR_ESPADA, FLOR_COPA]);
    p.puntos = [20, 10];
    p = jugar(p, flor(0), flor(1, 'contraflorAlResto'), quiero(0));
    expect(p.mano.flor.resultado?.puntos).toBe(10);
    expect(p.ganador).toBe(0);
  });

  it('la flor pendiente se responde antes de seguir', () => {
    const p = jugar(conFlor([FLOR_COPA, FLOR_ESPADA]), flor(0));
    expect(aplicar(p, play(0, c(5, 'copa'))).ok).toBe(false);
    expect(aplicar(p, truco(1)).ok).toBe(false);
  });
});

describe('seis jugadores (redondo)', () => {
  const manos = [
    [c(1, 'espada'), c(4, 'oro'), c(5, 'oro')],
    [c(3, 'basto'), c(4, 'basto'), c(5, 'basto')],
    [c(6, 'oro'), c(6, 'copa'), c(7, 'copa')],
    [c(12, 'oro'), c(11, 'oro'), c(10, 'copa')],
    [c(4, 'copa'), c(5, 'copa'), c(6, 'basto')],
    [c(2, 'espada'), c(12, 'copa'), c(11, 'copa')],
  ];

  it('tres contra tres, alternados, y la baza la gana el equipo de la carta más alta', () => {
    let p = partidaCon(manos);
    expect(vistaDe(p, 0).jugadores.map((j) => j.equipo)).toEqual([0, 1, 0, 1, 0, 1]);
    p = jugar(p, ...manos.map((m, i) => play(i, m[0]!)));
    expect(p.mano.bazas[0]!.resultado).toBe(0);
    expect(p.mano.turno).toBe(0);
  });

  it('el envido lo gana el tanto más alto de los seis', () => {
    const p = jugar(partidaCon(manos), envido(0), quiero(1));
    expect(p.mano.envido.resultado).toMatchObject({ ganador: 0, puntos: 2, tantos: [29, 29, 33, 20, 29, 20] });
  });

  it('se reparte a los seis, también sin sotas', () => {
    const p = crearPartida({ numPlayers: 6, puntosParaGanar: 30, sinSotas: true }, ['A', 'B', 'C', 'D', 'E', 'F'], 7);
    const todas = p.mano.repartidas.flat();
    expect(todas).toHaveLength(18);
    expect(new Set(todas.map((x) => `${x.numero}-${x.palo}`)).size).toBe(18);
  });
});

describe('pica-pica', () => {
  const nombres = ['A', 'B', 'C', 'D', 'E', 'F'];
  const config: Config = { numPlayers: 6, puntosParaGanar: 30, cantos: 'sistema', picaPica: { desde: 5, hasta: 20 } };

  /** Termina la mano redonda con un no quiero y pasa a la siguiente. */
  function cerrarRedonda(p: Partida): Partida {
    const quien = p.mano.turno;
    p = jugar(p, truco(quien), noQuiero((quien + 1) % 6));
    return jugar(p, { tipo: 'siguienteMano' });
  }

  it('fuera del rango se juega siempre redondo', () => {
    let p = crearPartida(config, nombres, 3);
    p = cerrarRedonda(p);
    expect(p.mano.duelos).toBeNull();
  });

  it('dentro del rango se alterna: una redonda y una de pica-pica con tres duelos de enfrentados', () => {
    let p = crearPartida(config, nombres, 3);
    p.puntos = [6, 2];
    p = cerrarRedonda(p);
    expect(p.mano.duelos?.map((d) => d.asientos)).toEqual([[0, 3], [4, 1], [2, 5]]);
    // Cada duelo tiene las cartas repartidas a esos asientos
    expect(p.mano.duelos![0]!.partida.mano.repartidas).toEqual([p.mano.repartidas[0], p.mano.repartidas[3]]);
    // La vista de cada uno es su duelo
    const v = vistaDe(p, 4);
    expect(v.jugadores.map((j) => j.nombre)).toEqual(['E', 'B']);
    expect(v.pica?.asientos).toEqual([4, 1]);
  });

  it('cada duelo suma a su equipo y la mano termina cuando terminan los tres', () => {
    let p = crearPartida(config, nombres, 3);
    p.puntos = [6, 2];
    p = cerrarRedonda(p);
    const antes = [...p.puntos];
    // En cada duelo, el que tiene el turno canta truco y el rival no quiere
    for (const d of p.mano.duelos!) {
      const local = d.partida.mano.turno;
      const asiento = d.asientos[local]!;
      const rival = d.asientos[1 - local]!;
      expect(aplicar(p, { tipo: 'siguienteMano' }).ok).toBe(false);
      p = jugar(p, truco(asiento), noQuiero(rival));
    }
    expect(p.puntos[0] + p.puntos[1]).toBe(antes[0]! + antes[1]! + 3);
    expect(p.mano.fin?.motivo).toBe('picaPica');
    // Después del pica-pica vuelve una redonda
    p = jugar(p, { tipo: 'siguienteMano' });
    expect(p.mano.duelos).toBeNull();
  });

  it('no se puede jugar en el duelo de otro', () => {
    let p = crearPartida(config, nombres, 3);
    p.puntos = [6, 2];
    p = cerrarRedonda(p);
    const d = p.mano.duelos![0]!;
    const local = d.partida.mano.turno;
    // El rival de este duelo no puede tirar fuera de turno, y su acción se valida en su duelo
    expect(aplicar(p, truco(d.asientos[1 - local]!)).ok).toBe(false);
  });

  it('sin pica-pica configurado, nunca se pica', () => {
    let p = crearPartida({ ...config, picaPica: null }, nombres, 3);
    p.puntos = [6, 2];
    p = cerrarRedonda(p);
    expect(p.mano.duelos).toBeNull();
  });
});
