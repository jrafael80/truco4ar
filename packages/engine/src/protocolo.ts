// Mensajes entre el servidor y la web. Solo tipos.

import type { Action, Config } from './partida.ts';
import type { View } from './vista.ts';

/** Lo que el servidor le manda a cada cliente (mensaje "mesa") cada vez que algo cambia. */
export interface TableInfo {
  code: string;
  config: Config;
  /** Antes de empezar: las 6 sillas (null si está libre). Con partida: los que juegan, en orden (el índice es el jugador). */
  seats: ({ name: string; connected: boolean } | null)[];
  /** Mi asiento, o null si miro (audiencia o pantalla compartida). */
  me: number | null;
  /** Los que miran sin jugar. */
  audience: { name: string; connected: boolean }[];
  isAudience: boolean;
  isHost: boolean;
  /** Último cambio de configuración en la sala: quién y qué. */
  lastChange: { name: string; text: string } | null;
  /** Este cliente es una pantalla compartida (tele, tablet): ve la mesa, no tiene mano. */
  isScreen: boolean;
  /** Hay al menos una pantalla compartida conectada: los celulares pueden mostrar solo la mano. */
  hasScreen: boolean;
  /** null mientras se espera a los jugadores. */
  view: View | null;
}

/** Opciones de la mesa: se crean con valores por defecto y se ajustan en la sala de espera (mensaje "configurar"). */
export interface TableOptions {
  pointsToWin: Config['pointsToWin'];
  /** 'voz' (por defecto): se canta en voz alta y se anotan los puntos al final de cada mano. */
  callMode?: Config['callMode'];
  noSotas?: boolean;
  flor?: boolean;
  /** Solo con 6: rango de puntos en que se pica. */
  picaPica?: Config['picaPica'];
}

/** Opciones al entrar a una mesa. */
export interface JoinOptions {
  name?: string;
  /** Entrar como pantalla compartida, sin asiento. */
  screen?: boolean;
}

/** Acción que manda un jugador: el servidor completa quién la hace. */
export type ClientAction = Action extends infer A
  ? A extends { player: number }
    ? Omit<A, 'player'>
    : A
  : never;
