import { Client, type Room } from '@colyseus/sdk';
import type { TableOptions } from '@truco/engine';

// En desarrollo la web la sirve Vite (5173) y el servidor está en 2567.
// Compilada, la sirve el mismo servidor del juego, en la misma carpeta que la
// página: en la raíz o detrás de un prefijo como /truco/.
const folder = location.pathname.slice(0, location.pathname.lastIndexOf('/') + 1);
const endpoint = import.meta.env.DEV
  ? `${location.protocol}//${location.hostname}:2567`
  : `${location.origin}${folder}`;

const sdkClient = new Client(endpoint);

const TOKEN_KEY = 'truco:reconnect';
const NAME_KEY = 'truco:name';

export function savedName(): string {
  try {
    return localStorage.getItem(NAME_KEY) ?? '';
  } catch {
    return '';
  }
}

function remember(room: Room, name?: string) {
  try {
    sessionStorage.setItem(TOKEN_KEY, JSON.stringify({ table: room.roomId, token: room.reconnectionToken }));
    if (name) localStorage.setItem(NAME_KEY, name);
  } catch {
    // Sin almacenamiento (modo privado): solo se pierde la reconexión al recargar.
  }
}

export function forget() {
  try {
    sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    // nada
  }
}

export async function createTable(name: string, options: Partial<TableOptions> = {}): Promise<Room> {
  const room = await sdkClient.create('table', { ...options, name: name });
  remember(room, name);
  return room;
}

export async function joinTable(code: string, name: string): Promise<Room> {
  const room = await sdkClient.joinById(code.trim().toUpperCase(), { name: name });
  remember(room, name);
  return room;
}

/** Entrar como pantalla compartida (tele, tablet): sin nombre ni asiento. */
export async function joinAsScreenDevice(code: string): Promise<Room> {
  const room = await sdkClient.joinById(code.trim().toUpperCase(), { screen: true });
  remember(room);
  return room;
}

/** Si esta pestaña ya estaba en una mesa (por ejemplo, al recargar), volver a entrar. */
export async function reconnectSaved(): Promise<Room | null> {
  let saved: { table: string; token: string } | null = null;
  try {
    saved = JSON.parse(sessionStorage.getItem(TOKEN_KEY) ?? 'null');
  } catch {
    return null;
  }
  if (!saved) return null;
  try {
    const room = await sdkClient.reconnect(saved.token);
    remember(room);
    return room;
  } catch {
    forget();
    return null;
  }
}

/** Texto para el usuario a partir de un error de Colyseus. */
export function errorMessage(e: unknown): string {
  const m = e instanceof Error ? e.message : String(e);
  if (/not found|invalid room/i.test(m)) return 'No existe una mesa con ese código';
  if (/fetch|network|ECONNREFUSED/i.test(m)) return 'No se pudo conectar con el servidor';
  return m;
}
