// Mensajes entre el servidor y la web. Solo tipos.

import type { Accion, Config } from './partida.ts';
import type { Vista } from './vista.ts';

/** Lo que el servidor le manda a cada cliente (mensaje "mesa") cada vez que algo cambia. */
export interface InfoMesa {
  codigo: string;
  config: Config;
  /** Antes de empezar: las 6 sillas (null si está libre). Con partida: los que juegan, en orden (el índice es el jugador). */
  asientos: ({ nombre: string; conectado: boolean } | null)[];
  /** Mi asiento, o null si miro (audiencia o pantalla compartida). */
  yo: number | null;
  /** Los que miran sin jugar. */
  audiencia: { nombre: string; conectado: boolean }[];
  soyAudiencia: boolean;
  soyAnfitrion: boolean;
  /** Último cambio de configuración en la sala: quién y qué. */
  ultimoCambio: { nombre: string; texto: string } | null;
  /** Este cliente es una pantalla compartida (tele, tablet): ve la mesa, no tiene mano. */
  soyPantalla: boolean;
  /** Hay al menos una pantalla compartida conectada: los celulares pueden mostrar solo la mano. */
  hayPantalla: boolean;
  /** null mientras se espera a los jugadores. */
  vista: Vista | null;
}

/** Opciones de la mesa: se crean con valores por defecto y se ajustan en la sala de espera (mensaje "configurar"). */
export interface OpcionesMesa {
  pointsToWin: Config['puntosParaGanar'];
  /** 'voz' (por defecto): se canta en voz alta y se anotan los puntos al final de cada mano. */
  cantos?: Config['cantos'];
  sinSotas?: boolean;
  flor?: boolean;
  /** Solo con 6: rango de puntos en que se pica. */
  picaPica?: Config['picaPica'];
}

/** Opciones al entrar a una mesa. */
export interface OpcionesUnirse {
  nombre?: string;
  /** Entrar como pantalla compartida, sin asiento. */
  pantalla?: boolean;
}

/** Acción que manda un jugador: el servidor completa quién la hace. */
export type AccionCliente = Accion extends infer A
  ? A extends { jugador: number }
    ? Omit<A, 'jugador'>
    : A
  : never;
