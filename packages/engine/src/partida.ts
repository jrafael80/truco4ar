// Estado de una partida y aplicación de acciones. Ver docs/REGLAS.md.

import { mezclar } from './azar.ts';
import { type Carta, crearMazo, mismaCarta, tanto, tantoFlor, tieneFlor, valorTruco } from './cartas.ts';

export type Equipo = 0 | 1;
export type CantoEnvido = 'envido' | 'realEnvido' | 'faltaEnvido';
export const CANTOS_ENVIDO: readonly CantoEnvido[] = ['envido', 'realEnvido', 'faltaEnvido'];
export type CantoFlor = 'flor' | 'contraflor' | 'contraflorAlResto';
export const CANTOS_FLOR: readonly CantoFlor[] = ['flor', 'contraflor', 'contraflorAlResto'];
/** 0: sin truco, 1: truco, 2: retruco, 3: vale cuatro */
export type NivelTruco = 0 | 1 | 2 | 3;

export type PuntosPartida = 18 | 24 | 30;
export const PUNTOS_PARTIDA: readonly PuntosPartida[] = [18, 24, 30];

export interface Config {
  numPlayers: 2 | 4 | 6;
  /** Siempre en malas y buenas: 9 y 9 (18), 12 y 12 (24) o 15 y 15 (30). */
  puntosParaGanar: PuntosPartida;
  /** Mazo sin sotas (36 cartas). */
  sinSotas?: boolean;
  /** Se juega con flor. */
  flor?: boolean;
  /**
   * Solo con 6: se alterna una mano redonda y una de pica-pica (tres duelos
   * contra el de enfrente) mientras el que va ganando tiene entre `desde` y
   * `hasta` puntos (sin incluir `hasta`).
   */
  picaPica?: { desde: number; hasta: number } | null;
  /**
   * 'sistema' (canto declarado): los cantos se tocan en el celular y el sistema calcula los puntos.
   * 'voz' (puntos declarados): se canta en voz alta; el sistema maneja las cartas y al final de la mano se anotan los puntos.
   */
  cantos?: 'sistema' | 'voz';
}

/**
 * Lo que se anota al final de una mano en el modo a viva voz, como en el papel:
 * los puntos de cada equipo [equipo 0, equipo 1] en cada juego.
 */
export interface Anotacion {
  /** La mano (truco): la gana un solo equipo, de 1 a 4. */
  truco: [number, number];
  envido: [number, number];
  flor: [number, number];
}

export const JUEGOS_ANOTACION = ['truco', 'envido', 'flor'] as const;

export interface Jugada {
  jugador: number;
  carta: Carta;
}

export interface Baza {
  jugadas: Jugada[];
  /** null mientras se juega */
  resultado: Equipo | 'parda' | null;
}

export interface EstadoTruco {
  /** Nivel querido (o 0 si no se cantó o no se quiso todavía). */
  nivel: NivelTruco;
  /** Equipo que quiso el último canto: es el único que puede subir. */
  puedeSubir: Equipo | null;
  /** Canto esperando respuesta. */
  pendiente: { nivel: 1 | 2 | 3; equipo: Equipo; jugador: number } | null;
}

export interface ResultadoEnvido {
  querido: boolean;
  ganador: Equipo;
  puntos: number;
  /** Tanto de cada jugador (solo si se quiso). */
  tantos: number[] | null;
}

export interface EstadoEnvido {
  cadena: CantoEnvido[];
  /** Equipo y jugador del último canto, si está esperando respuesta. */
  pendiente: { equipo: Equipo; jugador: number } | null;
  resultado: ResultadoEnvido | null;
}

export interface ResultadoFlor {
  /** true si se comparó (contraflor querida). */
  querido: boolean;
  ganador: Equipo;
  puntos: number;
  /** Tanto de flor de cada jugador (null si no tiene), solo si se comparó. */
  tantos: (number | null)[] | null;
}

export interface EstadoFlor {
  cadena: CantoFlor[];
  pendiente: { equipo: Equipo; jugador: number } | null;
  resultado: ResultadoFlor | null;
}

export type Evento =
  | { tipo: 'carta'; jugador: number; carta: Carta }
  | { tipo: 'truco'; jugador: number; nivel: 1 | 2 | 3 }
  | { tipo: 'envido'; jugador: number; canto: CantoEnvido }
  | { tipo: 'flor'; jugador: number; canto: CantoFlor }
  | { tipo: 'florResuelta'; resultado: ResultadoFlor }
  | { tipo: 'respuesta'; jugador: number; quiero: boolean; a: 'truco' | 'envido' | 'flor' }
  | { tipo: 'mazo'; jugador: number }
  | { tipo: 'baza'; numero: number; resultado: Equipo | 'parda' }
  | { tipo: 'envidoResuelto'; resultado: ResultadoEnvido }
  | { tipo: 'finMano'; ganador: Equipo; puntos: number; motivo: MotivoFin }
  | { tipo: 'cierre'; jugador: number }
  | { tipo: 'anotado'; jugador: number; anotacion: Anotacion };

export type MotivoFin = 'bazas' | 'noQuiero' | 'mazo' | 'finPartida' | 'anotado' | 'picaPica';

export interface Mano {
  numero: number;
  reparte: number;
  /** Jugador mano: el siguiente al que reparte. */
  lead: number;
  /** Cartas repartidas (para el tanto). */
  repartidas: Carta[][];
  /** Cartas que le quedan a cada jugador. */
  enMano: Carta[][];
  bazas: Baza[];
  turno: number;
  truco: EstadoTruco;
  envido: EstadoEnvido;
  flor: EstadoFlor;
  fin: { ganador: Equipo; puntos: number; motivo: MotivoFin } | null;
  /**
   * Puntos declarados: la mano terminó y falta anotar los puntos.
   * ganadorSugerido: por las bazas, o el rival de quien se fue al mazo.
   */
  aAnotar: { motivo: 'bazas' | 'mazo' | 'cierre'; ganadorSugerido: Equipo | null; jugador: number | null } | null;
  /** Modo a viva voz: lo anotado (se puede corregir hasta la mano siguiente). */
  anotacion: Anotacion | null;
  eventos: Evento[];
  /** Mano de pica-pica: un duelo por pareja de enfrentados. null en redondo. */
  duelos: Duelo[] | null;
}

/** Un duelo del pica-pica: un mano a mano completo entre dos asientos enfrentados. */
export interface Duelo {
  /** [asiento del equipo 0, asiento del equipo 1]. En el duelo son los jugadores 0 y 1. */
  asientos: [number, number];
  partida: Partida;
  /** Puntos de la partida al empezar la mano. */
  inicio: [number, number];
}

/** Enfrentados en la mesa de seis, con el del equipo 0 primero. */
export const PAREJAS_PICA: readonly [number, number][] = [
  [0, 3],
  [4, 1],
  [2, 5],
];

export interface Partida {
  config: Config;
  nombres: string[];
  puntos: [number, number];
  ganador: Equipo | null;
  mano: Mano;
  /** Estado del generador aleatorio. */
  azar: number;
}

export type Accion =
  | { tipo: 'jugarCarta'; jugador: number; carta: Carta }
  | { tipo: 'cantarTruco'; jugador: number }
  | { tipo: 'cantarEnvido'; jugador: number; canto: CantoEnvido }
  | { tipo: 'cantarFlor'; jugador: number; canto: CantoFlor }
  | { tipo: 'responder'; jugador: number; quiero: boolean }
  | { tipo: 'irseAlMazo'; jugador: number }
  | { tipo: 'cerrarMano'; jugador: number }
  | { tipo: 'anotar'; jugador: number; anotacion: Anotacion }
  | { tipo: 'siguienteMano' };

export type Resultado = { ok: true; partida: Partida } | { ok: false; error: string };

// ---------------------------------------------------------------- utilidades

export function equipoDe(jugador: number): Equipo {
  return (jugador % 2) as Equipo;
}

function otro(e: Equipo): Equipo {
  return (1 - e) as Equipo;
}

function cantidad(p: Partida): number {
  return p.config.numPlayers;
}

function bazaActual(m: Mano): Baza {
  return m.bazas[m.bazas.length - 1]!;
}

/** Jugadores en orden de juego empezando por el mano. */
function ordenDesdeMano(p: Partida): number[] {
  const n = cantidad(p);
  return Array.from({ length: n }, (_, i) => (p.mano.lead + i) % n);
}

function jugoEnPrimera(m: Mano, jugador: number): boolean {
  return m.bazas[0]!.jugadas.some((j) => j.jugador === jugador);
}

function valorMano(m: Mano): number {
  return m.truco.nivel === 0 ? 1 : m.truco.nivel + 1;
}

// ---------------------------------------------------------------- creación

export function crearPartida(config: Config, nombres: string[], semilla: number): Partida {
  if (nombres.length !== config.numPlayers) {
    throw new Error(`Se esperaban ${config.numPlayers} jugadores y hay ${nombres.length}`);
  }
  const p: Partida = {
    config,
    nombres: [...nombres],
    puntos: [0, 0],
    ganador: null,
    azar: semilla >>> 0,
    // se completa en repartir()
    mano: undefined as unknown as Mano,
  };
  // El que reparte la primera mano es el último asiento: el asiento 0 es mano.
  repartir(p, config.numPlayers - 1, 1);
  return p;
}

function repartir(p: Partida, reparte: number, numero: number): void {
  const n = cantidad(p);
  const anterior = p.mano as Mano | undefined;
  const [mazo, azar] = mezclar(crearMazo(p.config.sinSotas), p.azar);
  p.azar = azar;
  const lead = (reparte + 1) % n;
  const repartidas: Carta[][] = Array.from({ length: n }, () => []);
  // Una carta por vez a cada jugador, empezando por el mano.
  for (let vuelta = 0; vuelta < 3; vuelta++) {
    for (let i = 0; i < n; i++) {
      repartidas[(lead + i) % n]!.push(mazo[vuelta * n + i]!);
    }
  }
  p.mano = manoNueva(numero, reparte, lead, repartidas);
  if (tocaPicaPica(p, anterior)) {
    p.mano.duelos = PAREJAS_PICA.map(([a, b]) => crearDuelo(p, a, b));
  }
}

function manoNueva(numero: number, reparte: number, lead: number, repartidas: Carta[][]): Mano {
  return {
    numero,
    reparte,
    lead: lead,
    repartidas,
    enMano: repartidas.map((c) => [...c]),
    bazas: [{ jugadas: [], resultado: null }],
    turno: lead,
    truco: { nivel: 0, puedeSubir: null, pendiente: null },
    envido: { cadena: [], pendiente: null, resultado: null },
    flor: { cadena: [], pendiente: null, resultado: null },
    fin: null,
    aAnotar: null,
    anotacion: null,
    eventos: [],
    duelos: null,
  };
}

/** Se pica después de una mano redonda, si el que va ganando está dentro del rango. */
export function tocaPicaPica(p: Partida, anterior: Mano | undefined): boolean {
  const r = p.config.picaPica;
  if (p.config.numPlayers !== 6 || !r || !anterior || anterior.duelos) return false;
  const max = Math.max(p.puntos[0], p.puntos[1]);
  return max >= r.desde && max < r.hasta;
}

function crearDuelo(p: Partida, a: number, b: number): Duelo {
  const m = p.mano;
  const n = cantidad(p);
  const distancia = (j: number) => (j - m.lead + n) % n;
  // Es mano en el duelo el que está más cerca del mano de la mesa.
  const manoLocal = distancia(a) < distancia(b) ? 0 : 1;
  const duelo: Partida = {
    config: { ...p.config, numPlayers: 2, picaPica: null },
    nombres: [p.nombres[a]!, p.nombres[b]!],
    puntos: [p.puntos[0], p.puntos[1]],
    ganador: null,
    azar: 0,
    mano: manoNueva(m.numero, 1 - manoLocal, manoLocal, [m.repartidas[a]!, m.repartidas[b]!]),
  };
  return { asientos: [a, b], partida: duelo, inicio: [p.puntos[0], p.puntos[1]] };
}

/** El duelo de un asiento y su lugar en él. */
export function dueloDe(m: Mano, jugador: number): { duelo: Duelo; local: 0 | 1 } | null {
  for (const duelo of m.duelos ?? []) {
    const local = duelo.asientos.indexOf(jugador);
    if (local >= 0) return { duelo, local: local as 0 | 1 };
  }
  return null;
}

/** Suma a la partida lo que va dando cada duelo y cierra la mano cuando terminan todos. */
function sincronizarPica(p: Partida): void {
  const m = p.mano;
  const duelos = m.duelos!;
  const inicio = duelos[0]!.inicio;
  const hecho: [number, number] = [0, 0];
  for (const d of duelos) {
    hecho[0] += d.partida.puntos[0] - d.inicio[0];
    hecho[1] += d.partida.puntos[1] - d.inicio[1];
  }
  p.puntos = [inicio[0] + hecho[0], inicio[1] + hecho[1]];
  const meta = p.config.puntosParaGanar;
  p.ganador = p.puntos[0] >= meta || p.puntos[1] >= meta ? (p.puntos[0] >= p.puntos[1] ? 0 : 1) : null;
  if (p.ganador !== null || duelos.every((d) => d.partida.mano.fin)) {
    const ganador: Equipo = hecho[0] >= hecho[1] ? 0 : 1;
    m.fin = { ganador, puntos: hecho[ganador], motivo: 'picaPica' };
  } else {
    m.fin = null;
  }
}

// ---------------------------------------------------------------- validación

/** Devuelve un mensaje de error si la acción no vale, o null si vale. */
export function validar(p: Partida, a: Accion): string | null {
  const m = p.mano;
  if (a.tipo === 'siguienteMano') {
    if (p.ganador !== null) return 'La partida terminó';
    if (!m.fin) return 'La mano todavía no terminó';
    return null;
  }
  const voz = p.config.cantos === 'voz';
  if (m.duelos && a.tipo === 'anotar') {
    const d = Number.isInteger(a.jugador) ? dueloDe(m, a.jugador) : null;
    if (!d) return 'Jugador inválido';
    return validar(d.duelo.partida, { ...a, jugador: d.local });
  }
  if (a.tipo === 'anotar') return validarAnotacion(p, a);
  if (p.ganador !== null) return 'La partida terminó';
  if (m.duelos && m.fin) return 'La mano terminó';
  if (m.fin || m.aAnotar) return 'La mano terminó';
  if (!['jugarCarta', 'cantarTruco', 'cantarEnvido', 'cantarFlor', 'responder', 'irseAlMazo', 'cerrarMano'].includes(a.tipo)) {
    return 'Acción desconocida';
  }
  if (voz && ['cantarTruco', 'cantarEnvido', 'cantarFlor', 'responder'].includes(a.tipo)) {
    return 'En esta mesa los cantos son a viva voz';
  }
  if (!Number.isInteger(a.jugador) || a.jugador < 0 || a.jugador >= cantidad(p)) {
    return 'Jugador inválido';
  }
  if (m.duelos) {
    const d = dueloDe(m, a.jugador)!;
    return validar(d.duelo.partida, { ...a, jugador: d.local });
  }
  const eq = equipoDe(a.jugador);
  const hayCanto = m.truco.pendiente !== null || m.envido.pendiente !== null || m.flor.pendiente !== null;

  switch (a.tipo) {
    case 'jugarCarta': {
      if (typeof a.carta !== 'object' || a.carta === null) return 'Carta inválida';
      if (hayCanto) return 'Hay un canto esperando respuesta';
      if (m.turno !== a.jugador) return 'No es tu turno';
      if (!m.enMano[a.jugador]!.some((c) => mismaCarta(c, a.carta))) return 'No tenés esa carta';
      return null;
    }
    case 'cerrarMano':
      if (!voz) return 'En esta mesa la mano se cierra con los cantos';
      return null;
    case 'irseAlMazo': {
      // Con puntos declarados se canta en voz alta: cualquiera puede irse al mazo en cualquier momento.
      if (voz) return null;
      if (hayCanto) return 'Hay un canto esperando respuesta';
      if (m.turno !== a.jugador) return 'No es tu turno';
      return null;
    }
    case 'cantarTruco': {
      if (m.envido.pendiente) return 'Primero hay que responder el envido';
      if (m.flor.pendiente) return 'Primero hay que responder la flor';
      const pend = m.truco.pendiente;
      if (pend) {
        // Responder subiendo: lo hace el equipo que recibió el canto.
        if (pend.equipo === eq) return 'Tu equipo ya cantó';
        if (pend.nivel === 3) return 'No se puede subir más que vale cuatro';
        return null;
      }
      if (m.turno !== a.jugador) return 'No es tu turno';
      if (m.truco.nivel === 3) return 'Ya se cantó vale cuatro';
      if (m.truco.nivel > 0 && m.truco.puedeSubir !== eq) return 'El quiero lo tiene el otro equipo';
      return null;
    }
    case 'cantarEnvido': {
      if (!CANTOS_ENVIDO.includes(a.canto)) return 'Canto inválido';
      if (m.envido.resultado) return 'El envido ya se jugó';
      if (m.flor.cadena.length > 0) return 'Se cantó flor: no hay envido';
      if (p.config.flor && tieneFlor(m.repartidas[a.jugador]!)) return 'Con flor no se canta envido';
      if (m.bazas.length > 1) return 'El envido solo se canta en la primera';
      if (jugoEnPrimera(m, a.jugador)) return 'Ya tiraste tu carta en la primera';
      const env = m.envido;
      if (env.pendiente) {
        // Subir el envido: lo hace el equipo que lo recibió.
        if (env.pendiente.equipo === eq) return 'Tu equipo ya cantó';
        return puedeSeguirCadena(env.cadena, a.canto);
      }
      const pend = m.truco.pendiente;
      if (pend) {
        // El envido está primero: se puede contestar el truco con envido.
        if (pend.equipo === eq) return 'Tu equipo cantó truco';
        if (pend.nivel !== 1) return 'Ya no se puede cantar envido';
        return null;
      }
      if (m.truco.nivel > 0) return 'Ya se quiso el truco';
      if (m.turno !== a.jugador) return 'No es tu turno';
      return null;
    }
    case 'cantarFlor':
      return validarFlor(p, a.jugador, a.canto);
    case 'responder': {
      if (typeof a.quiero !== 'boolean') return 'Respuesta inválida';
      if (m.flor.pendiente) {
        if (m.flor.pendiente.equipo === eq) return 'Le toca responder al otro equipo';
        if (a.quiero && m.flor.cadena.at(-1) === 'flor') return 'A la flor se le contesta con contraflor o achicándose';
        return null;
      }
      if (m.envido.pendiente) {
        if (m.envido.pendiente.equipo === eq) return 'Le toca responder al otro equipo';
        return null;
      }
      if (m.truco.pendiente) {
        if (m.truco.pendiente.equipo === eq) return 'Le toca responder al otro equipo';
        return null;
      }
      return 'No hay nada que responder';
    }
  }
}

function validarFlor(p: Partida, jugador: number, canto: CantoFlor): string | null {
  const m = p.mano;
  const eq = equipoDe(jugador);
  if (!p.config.flor) return 'En esta mesa no se juega con flor';
  if (!CANTOS_FLOR.includes(canto)) return 'Canto inválido';
  if (!tieneFlor(m.repartidas[jugador]!)) return 'No tenés flor';
  if (m.flor.resultado) return 'La flor ya se jugó';
  if (m.bazas.length > 1) return 'La flor se canta en la primera';
  const fp = m.flor.pendiente;
  if (fp) {
    if (fp.equipo === eq) return 'Tu equipo ya cantó';
    const ultimo = m.flor.cadena.at(-1);
    if (canto === 'flor') return 'Ya se cantó flor';
    if (canto === 'contraflor' && ultimo !== 'flor') return 'Ya se cantó contraflor';
    if (canto === 'contraflorAlResto' && ultimo === 'contraflorAlResto') return 'Ya se cantó al resto';
    return null;
  }
  if (canto !== 'flor') return 'Primero hay que cantar flor';
  if (jugoEnPrimera(m, jugador)) return 'Ya tiraste tu carta en la primera';
  if (m.envido.resultado) return 'El envido ya se jugó';
  if (m.envido.pendiente) return m.envido.pendiente.equipo === eq ? 'Tu equipo cantó envido' : null;
  const tp = m.truco.pendiente;
  if (tp) {
    if (tp.equipo === eq) return 'Tu equipo cantó truco';
    return tp.nivel === 1 ? null : 'Ya no se puede cantar flor';
  }
  if (m.truco.nivel > 0) return 'Ya se quiso el truco';
  if (m.turno !== jugador) return 'No es tu turno';
  return null;
}

function validarAnotacion(p: Partida, a: Extract<Accion, { tipo: 'anotar' }>): string | null {
  if (p.config.cantos !== 'voz') return 'En esta mesa los puntos los cuenta el sistema';
  if (!Number.isInteger(a.jugador) || a.jugador < 0 || a.jugador >= cantidad(p)) return 'Jugador inválido';
  if (!p.mano.aAnotar) return 'Todavía no terminó la mano';
  const n = a.anotacion as Partial<Anotacion> | null;
  const par = (x: unknown, max: number) =>
    Array.isArray(x) && x.length === 2 && x.every((v) => Number.isInteger(v) && v >= 0 && v <= max);
  if (typeof n !== 'object' || n === null) return 'Anotación inválida';
  const meta = p.config.puntosParaGanar;
  if (!par(n.truco, 4)) return 'Los puntos de la mano van de 0 a 4';
  if (n.truco![0] > 0 === n.truco![1] > 0) return 'La mano la gana un solo equipo';
  if (!par(n.envido, meta)) return `Los puntos del envido van de 0 a ${meta}`;
  if (n.envido![0] > 0 && n.envido![1] > 0) return 'El envido lo gana un solo equipo';
  if (!par(n.flor, meta)) return `Los puntos de la flor van de 0 a ${meta}`;
  if (!p.config.flor && (n.flor![0] > 0 || n.flor![1] > 0)) return 'En esta mesa no se juega con flor';
  return null;
}

function puedeSeguirCadena(cadena: CantoEnvido[], canto: CantoEnvido): string | null {
  if (cadena.includes('faltaEnvido')) return 'Después de la falta no se puede subir';
  if (canto === 'faltaEnvido') return null;
  if (canto === 'realEnvido') {
    return cadena.includes('realEnvido') ? 'Ya se cantó real envido' : null;
  }
  // canto === 'envido'
  if (cadena.includes('realEnvido')) return 'Después de real envido no va envido';
  if (cadena.filter((c) => c === 'envido').length >= 2) return 'Ya se cantó envido dos veces';
  return null;
}

// ---------------------------------------------------------------- aplicación

export function aplicar(partida: Partida, a: Accion): Resultado {
  const error = validar(partida, a);
  if (error) return { ok: false, error };
  const p = structuredClone(partida);
  const m = p.mano;

  if (m.duelos && a.tipo !== 'siguienteMano') {
    const d = dueloDe(m, a.jugador)!;
    const r = aplicar(d.duelo.partida, { ...a, jugador: d.local });
    if (!r.ok) return r;
    d.duelo.partida = r.partida;
    sincronizarPica(p);
    return { ok: true, partida: p };
  }

  switch (a.tipo) {
    case 'siguienteMano':
      repartir(p, (m.reparte + 1) % cantidad(p), m.numero + 1);
      break;

    case 'jugarCarta':
      jugarCarta(p, a.jugador, a.carta);
      break;

    case 'cerrarMano':
      m.aAnotar = { motivo: 'cierre', ganadorSugerido: null, jugador: a.jugador };
      m.eventos.push({ tipo: 'cierre', jugador: a.jugador });
      break;

    case 'anotar':
      anotar(p, a.jugador, a.anotacion);
      break;

    case 'irseAlMazo':
      m.eventos.push({ tipo: 'mazo', jugador: a.jugador });
      if (p.config.cantos === 'voz') {
        m.aAnotar = { motivo: 'mazo', ganadorSugerido: otro(equipoDe(a.jugador)), jugador: a.jugador };
        break;
      }
      terminarMano(p, otro(equipoDe(a.jugador)), valorMano(m), 'mazo');
      break;

    case 'cantarTruco': {
      const eq = equipoDe(a.jugador);
      const pend = m.truco.pendiente;
      if (pend) {
        // Subir equivale a querer lo anterior.
        m.truco.nivel = pend.nivel;
        m.truco.puedeSubir = eq;
      }
      const nivel = (m.truco.nivel + 1) as 1 | 2 | 3;
      m.truco.pendiente = { nivel, equipo: eq, jugador: a.jugador };
      m.eventos.push({ tipo: 'truco', jugador: a.jugador, nivel });
      break;
    }

    case 'cantarEnvido':
      m.envido.cadena.push(a.canto);
      m.envido.pendiente = { equipo: equipoDe(a.jugador), jugador: a.jugador };
      m.eventos.push({ tipo: 'envido', jugador: a.jugador, canto: a.canto });
      break;

    case 'cantarFlor': {
      const eq = equipoDe(a.jugador);
      m.eventos.push({ tipo: 'flor', jugador: a.jugador, canto: a.canto });
      if (a.canto === 'flor') {
        // La flor anula el envido.
        m.envido.pendiente = null;
        m.envido.cadena = [];
      }
      m.flor.cadena.push(a.canto);
      const rivalTieneFlor = m.repartidas.some((c, j) => equipoDe(j) !== eq && tieneFlor(c));
      if (a.canto === 'flor' && !rivalTieneFlor) {
        resolverFlor(p, { querido: false, ganador: eq, puntos: 3, tantos: null });
      } else {
        m.flor.pendiente = { equipo: eq, jugador: a.jugador };
      }
      break;
    }

    case 'responder':
      if (m.flor.pendiente) {
        m.eventos.push({ tipo: 'respuesta', jugador: a.jugador, quiero: a.quiero, a: 'flor' });
        const cantor = m.flor.pendiente.equipo;
        const cadena = m.flor.cadena;
        if (a.quiero) {
          const tantos = m.repartidas.map(tantoFlor);
          const mejor = Math.max(...tantos.map((t) => t ?? -1));
          const ganador = equipoDe(ordenDesdeMano(p).find((j) => tantos[j] === mejor)!);
          const puntos = cadena.at(-1) === 'contraflorAlResto' ? puntosFalta(p) : 6;
          resolverFlor(p, { querido: true, ganador, puntos, tantos });
        } else {
          // Achicarse ante la flor o no querer la contraflor.
          const puntos = cadena.at(-1) === 'contraflorAlResto' && cadena.includes('contraflor') ? 6 : 4;
          resolverFlor(p, { querido: false, ganador: cantor, puntos, tantos: null });
        }
        break;
      }
      if (m.envido.pendiente) {
        m.eventos.push({ tipo: 'respuesta', jugador: a.jugador, quiero: a.quiero, a: 'envido' });
        resolverEnvido(p, a.quiero);
      } else {
        const pend = m.truco.pendiente!;
        m.eventos.push({ tipo: 'respuesta', jugador: a.jugador, quiero: a.quiero, a: 'truco' });
        m.truco.pendiente = null;
        if (a.quiero) {
          m.truco.nivel = pend.nivel;
          m.truco.puedeSubir = equipoDe(a.jugador);
        } else {
          // No querido: el que cantó se lleva lo que valía antes del canto.
          terminarMano(p, pend.equipo, pend.nivel, 'noQuiero');
        }
      }
      break;
  }
  return { ok: true, partida: p };
}

function jugarCarta(p: Partida, jugador: number, carta: Carta): void {
  const m = p.mano;
  const held = m.enMano[jugador]!;
  held.splice(held.findIndex((c) => mismaCarta(c, carta)), 1);
  const baza = bazaActual(m);
  baza.jugadas.push({ jugador, carta });
  m.eventos.push({ tipo: 'carta', jugador, carta });

  if (baza.jugadas.length < cantidad(p)) {
    m.turno = (jugador + 1) % cantidad(p);
    return;
  }

  // Baza completa
  const { resultado, abre } = resolverBaza(baza);
  baza.resultado = resultado;
  m.eventos.push({ tipo: 'baza', numero: m.bazas.length, resultado });

  const ganador = ganadorMano(
    m.bazas.map((b) => b.resultado!),
    equipoDe(m.lead),
  );
  if (ganador !== null) {
    if (p.config.cantos === 'voz') {
      // A viva voz: el sistema no sabe lo que se cantó; se anota al final.
      m.aAnotar = { motivo: 'bazas', ganadorSugerido: ganador, jugador: null };
    } else {
      terminarMano(p, ganador, valorMano(m), 'bazas');
    }
    return;
  }
  m.bazas.push({ jugadas: [], resultado: null });
  m.turno = abre;
}

/** Quién gana la baza y quién abre la siguiente. */
export function resolverBaza(baza: Baza): { resultado: Equipo | 'parda'; abre: number } {
  const max = Math.max(...baza.jugadas.map((j) => valorTruco(j.carta)));
  const top = baza.jugadas.filter((j) => valorTruco(j.carta) === max);
  const abre = top[0]!.jugador;
  const equipos = new Set(top.map((j) => equipoDe(j.jugador)));
  const resultado = equipos.size === 1 ? equipoDe(abre) : 'parda';
  return { resultado, abre };
}

/** Ganador de la mano según los resultados de las bazas jugadas, o null si sigue. */
export function ganadorMano(r: (Equipo | 'parda')[], equipoMano: Equipo): Equipo | null {
  const ganadas = [0, 1].map((e) => r.filter((x) => x === e).length);
  if (ganadas[0]! >= 2) return 0;
  if (ganadas[1]! >= 2) return 1;
  const [b1, b2, b3] = r;
  if (b2 === undefined) return null;
  if (b1 === 'parda') {
    if (b2 !== 'parda') return b2;
    if (b3 === undefined) return null;
    return b3 === 'parda' ? equipoMano : b3;
  }
  // b1 lo ganó un equipo
  if (b2 === 'parda') return b1!;
  if (b3 === undefined) return null;
  // Uno y uno: si la tercera es parda, gana el de la primera.
  return b3 === 'parda' ? b1! : b3;
}

function puntosFalta(p: Partida): number {
  return p.config.puntosParaGanar - Math.max(p.puntos[0], p.puntos[1]);
}

function valorCadena(p: Partida, cadena: CantoEnvido[]): number {
  if (cadena.includes('faltaEnvido')) return puntosFalta(p);
  return cadena.reduce((s, c) => s + (c === 'envido' ? 2 : 3), 0);
}

function resolverEnvido(p: Partida, quiero: boolean): void {
  const m = p.mano;
  const env = m.envido;
  const cantor = env.pendiente!.equipo;
  env.pendiente = null;

  let resultado: ResultadoEnvido;
  if (!quiero) {
    const previa = env.cadena.slice(0, -1);
    resultado = {
      querido: false,
      ganador: cantor,
      puntos: previa.length === 0 ? 1 : valorCadena(p, previa),
      tantos: null,
    };
  } else {
    const tantos = m.repartidas.map(tanto);
    const mejor = Math.max(...tantos);
    // Empate: gana el más mano.
    const ganadorJugador = ordenDesdeMano(p).find((j) => tantos[j] === mejor)!;
    resultado = {
      querido: true,
      ganador: equipoDe(ganadorJugador),
      puntos: valorCadena(p, env.cadena),
      tantos,
    };
  }
  env.resultado = resultado;
  m.eventos.push({ tipo: 'envidoResuelto', resultado });
  sumar(p, resultado.ganador, resultado.puntos);
  if (p.ganador !== null) {
    m.fin = { ganador: resultado.ganador, puntos: 0, motivo: 'finPartida' };
    m.truco.pendiente = null;
  }
}

function resolverFlor(p: Partida, resultado: ResultadoFlor): void {
  const m = p.mano;
  m.flor.pendiente = null;
  m.flor.resultado = resultado;
  m.eventos.push({ tipo: 'florResuelta', resultado });
  sumar(p, resultado.ganador, resultado.puntos);
  if (p.ganador !== null) {
    m.fin = { ganador: resultado.ganador, puntos: 0, motivo: 'finPartida' };
    m.truco.pendiente = null;
  }
}

function terminarMano(p: Partida, ganador: Equipo, puntos: number, motivo: MotivoFin): void {
  const m = p.mano;
  m.fin = { ganador, puntos, motivo };
  m.eventos.push({ tipo: 'finMano', ganador, puntos, motivo });
  sumar(p, ganador, puntos);
}

function anotar(p: Partida, jugador: number, n: Anotacion): void {
  const m = p.mano;
  const total = (x: Anotacion, eq: Equipo) => x.truco[eq] + x.envido[eq] + x.flor[eq];
  // Corrección: se descuenta lo anotado antes.
  if (m.anotacion) {
    p.puntos[0] -= total(m.anotacion, 0);
    p.puntos[1] -= total(m.anotacion, 1);
  }
  const anotacion: Anotacion = {
    truco: [n.truco[0], n.truco[1]],
    envido: [n.envido[0], n.envido[1]],
    flor: [n.flor[0], n.flor[1]],
  };
  p.puntos[0] += total(anotacion, 0);
  p.puntos[1] += total(anotacion, 1);
  m.anotacion = anotacion;
  const ganadorMano: Equipo = anotacion.truco[0] > 0 ? 0 : 1;
  m.fin = { ganador: ganadorMano, puntos: anotacion.truco[ganadorMano], motivo: 'anotado' };
  m.eventos.push({ tipo: 'anotado', jugador, anotacion });
  // Envido y flor se cuentan primero: si con ellos alguien llega, gana ese equipo.
  const meta = p.config.puntosParaGanar;
  const antesDeLaMano: [number, number] = [p.puntos[0] - anotacion.truco[0], p.puntos[1] - anotacion.truco[1]];
  if (antesDeLaMano[0] >= meta) p.ganador = 0;
  else if (antesDeLaMano[1] >= meta) p.ganador = 1;
  else if (p.puntos[ganadorMano] >= meta) p.ganador = ganadorMano;
  else p.ganador = null;
}

function sumar(p: Partida, equipo: Equipo, puntos: number): void {
  p.puntos[equipo] += puntos;
  if (p.ganador === null && p.puntos[equipo] >= p.config.puntosParaGanar) {
    p.ganador = equipo;
  }
}
