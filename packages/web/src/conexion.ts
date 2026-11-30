import { Client, type Room } from '@colyseus/sdk';
import type { OpcionesMesa } from '@truco/engine';

// En desarrollo la web la sirve Vite (5173) y el servidor está en 2567.
// Compilada, la sirve el mismo servidor del juego, en la misma carpeta que la
// página: en la raíz o detrás de un prefijo como /truco/.
const carpeta = location.pathname.slice(0, location.pathname.lastIndexOf('/') + 1);
const endpoint = import.meta.env.DEV
  ? `${location.protocol}//${location.hostname}:2567`
  : `${location.origin}${carpeta}`;

const cliente = new Client(endpoint);

const CLAVE_TOKEN = 'truco:reconexion';
const CLAVE_NOMBRE = 'truco:nombre';

export function nombreGuardado(): string {
  try {
    return localStorage.getItem(CLAVE_NOMBRE) ?? '';
  } catch {
    return '';
  }
}

function recordar(room: Room, nombre?: string) {
  try {
    sessionStorage.setItem(CLAVE_TOKEN, JSON.stringify({ mesa: room.roomId, token: room.reconnectionToken }));
    if (nombre) localStorage.setItem(CLAVE_NOMBRE, nombre);
  } catch {
    // Sin almacenamiento (modo privado): solo se pierde la reconexión al recargar.
  }
}

export function olvidar() {
  try {
    sessionStorage.removeItem(CLAVE_TOKEN);
  } catch {
    // nada
  }
}

export async function crearMesa(nombre: string, opciones: Partial<OpcionesMesa> = {}): Promise<Room> {
  const room = await cliente.create('mesa', { ...opciones, nombre });
  recordar(room, nombre);
  return room;
}

export async function unirse(codigo: string, nombre: string): Promise<Room> {
  const room = await cliente.joinById(codigo.trim().toUpperCase(), { nombre });
  recordar(room, nombre);
  return room;
}

/** Entrar como pantalla compartida (tele, tablet): sin nombre ni asiento. */
export async function unirseComoPantalla(codigo: string): Promise<Room> {
  const room = await cliente.joinById(codigo.trim().toUpperCase(), { pantalla: true });
  recordar(room);
  return room;
}

/** Si esta pestaña ya estaba en una mesa (por ejemplo, al recargar), volver a entrar. */
export async function reconectar(): Promise<Room | null> {
  let guardado: { mesa: string; token: string } | null = null;
  try {
    guardado = JSON.parse(sessionStorage.getItem(CLAVE_TOKEN) ?? 'null');
  } catch {
    return null;
  }
  if (!guardado) return null;
  try {
    const room = await cliente.reconnect(guardado.token);
    recordar(room);
    return room;
  } catch {
    olvidar();
    return null;
  }
}

/** Texto para el usuario a partir de un error de Colyseus. */
export function mensajeDeError(e: unknown): string {
  const m = e instanceof Error ? e.message : String(e);
  if (/not found|invalid room/i.test(m)) return 'No existe una mesa con ese código';
  if (/fetch|network|ECONNREFUSED/i.test(m)) return 'No se pudo conectar con el servidor';
  return m;
}
