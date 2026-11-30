// Lo que cada jugador puede ver y hacer. Nunca incluye las cartas de los demás.

import { type Carta, tanto } from './cartas.ts';
import {
  type Accion,
  type Baza,
  type CantoEnvido,
  type CantoFlor,
  type EstadoFlor,
  type Equipo,
  type EstadoEnvido,
  type EstadoTruco,
  type Evento,
  type Mano,
  type Partida,
  equipoDe,
  validar,
} from './partida.ts';

export interface AccionesPosibles {
  jugarCarta: boolean;
  /** Nivel que se cantaría (1 truco, 2 retruco, 3 vale cuatro) o null. */
  truco: 1 | 2 | 3 | null;
  envido: CantoEnvido[];
  flor: CantoFlor[];
  responder: boolean;
  /** Se puede responder "quiero" (a la flor sola no: se contesta con contraflor o achicándose). */
  quiero: boolean;
  irseAlMazo: boolean;
  /** Modo a viva voz: dar por terminada la mano (no quiero, al mazo). */
  cerrarMano: boolean;
  /** Modo a viva voz: anotar (o corregir) los puntos de la mano. */
  anotar: boolean;
  siguienteMano: boolean;
}

export interface Vista {
  /** Asiento del jugador, o null para la pantalla compartida. */
  yo: number | null;
  config: Partida['config'];
  jugadores: { nombre: string; equipo: Equipo; cartasEnMano: number }[];
  puntos: [number, number];
  ganador: Equipo | null;
  mano: {
    numero: number;
    reparte: number;
    mano: number;
    turno: number;
    bazas: Baza[];
    truco: EstadoTruco;
    envido: EstadoEnvido;
    flor: EstadoFlor;
    fin: Mano['fin'];
    eventos: Evento[];
    aAnotar: Mano['aAnotar'];
    anotacion: Mano['anotacion'];
    /** Tanto de cada jugador: solo al terminar la mano en el modo a viva voz, para ayudar a anotar el envido. */
    tantos: number[] | null;
  };
  miMano: Carta[];
  acciones: AccionesPosibles;
}

const SIN_ACCIONES: AccionesPosibles = {
  jugarCarta: false,
  truco: null,
  envido: [],
  flor: [],
  responder: false,
  quiero: false,
  irseAlMazo: false,
  cerrarMano: false,
  anotar: false,
  siguienteMano: false,
};

export function accionesPosibles(p: Partida, jugador: number): AccionesPosibles {
  const vale = (a: Accion) => validar(p, a) === null;
  const m = p.mano;
  const primera = m.enMano[jugador]?.[0];
  const nivelTruco = (m.truco.pendiente ? m.truco.pendiente.nivel : m.truco.nivel) + 1;
  return {
    jugarCarta: primera !== undefined && vale({ tipo: 'jugarCarta', jugador, carta: primera }),
    truco: nivelTruco <= 3 && vale({ tipo: 'cantarTruco', jugador }) ? (nivelTruco as 1 | 2 | 3) : null,
    envido: (['envido', 'realEnvido', 'faltaEnvido'] as const).filter((canto) =>
      vale({ tipo: 'cantarEnvido', jugador, canto }),
    ),
    flor: (['flor', 'contraflor', 'contraflorAlResto'] as const).filter((canto) =>
      vale({ tipo: 'cantarFlor', jugador, canto }),
    ),
    responder: vale({ tipo: 'responder', jugador, quiero: false }),
    quiero: vale({ tipo: 'responder', jugador, quiero: true }),
    irseAlMazo: vale({ tipo: 'irseAlMazo', jugador }),
    cerrarMano: vale({ tipo: 'cerrarMano', jugador }),
    anotar:
      p.config.cantos === 'voz' &&
      p.mano.aAnotar !== null &&
      vale({ tipo: 'anotar', jugador, anotacion: { mano: { ganador: 0, puntos: 1 }, envido: null } }),
    siguienteMano: vale({ tipo: 'siguienteMano' }),
  };
}

export function vistaDe(p: Partida, jugador: number | null): Vista {
  const m = p.mano;
  return structuredClone({
    yo: jugador,
    config: p.config,
    jugadores: p.nombres.map((nombre, i) => ({
      nombre,
      equipo: equipoDe(i),
      cartasEnMano: m.enMano[i]!.length,
    })),
    puntos: p.puntos,
    ganador: p.ganador,
    mano: {
      numero: m.numero,
      reparte: m.reparte,
      mano: m.mano,
      turno: m.turno,
      bazas: m.bazas,
      truco: m.truco,
      envido: m.envido,
      flor: m.flor,
      fin: m.fin,
      eventos: m.eventos,
      aAnotar: m.aAnotar,
      anotacion: m.anotacion,
      tantos: m.aAnotar ? m.repartidas.map(tanto) : null,
    },
    miMano: jugador === null ? [] : m.enMano[jugador]!,
    acciones: jugador === null ? SIN_ACCIONES : accionesPosibles(p, jugador),
  });
}
