// Una sala por mesa. El estado del juego vive acá y a cada cliente se le manda solo su vista.

import { type Client, Room, ServerError } from '@colyseus/core';
import {
  type Accion,
  type AccionCliente,
  type Config,
  type InfoMesa,
  type OpcionesMesa,
  type OpcionesUnirse,
  type Partida,
  PUNTOS_PARTIDA,
  aplicar,
  crearPartida,
  vistaDe,
} from '@truco/engine';

interface Asiento {
  nombre: string;
  /** null si el jugador se fue (su lugar queda para que vuelva con el mismo nombre). */
  sessionId: string | null;
  conectado: boolean;
}

/** Sin letras ni números que se confundan (O/0, I/1). */
const ALFABETO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const SEGUNDOS_PARA_RECONECTAR = 300;

export function codigoNuevo(largo = 4): string {
  return Array.from({ length: largo }, () => ALFABETO[Math.floor(Math.random() * ALFABETO.length)]).join('');
}

export class MesaRoom extends Room {
  config!: Config;
  asientos: (Asiento | null)[] = [];
  anfitrion: string | null = null;
  partida: Partida | null = null;
  /** sessionIds de las pantallas compartidas. */
  pantallas = new Set<string>();

  onCreate(opciones: Partial<OpcionesMesa>) {
    this.config = {
      jugadores: opciones?.jugadores === 4 || opciones?.jugadores === 6 ? opciones.jugadores : 2,
      puntosParaGanar: PUNTOS_PARTIDA.find((x) => x === opciones?.puntos) ?? 30,
      sinSotas: opciones?.sinSotas === true,
      flor: opciones?.flor === true,
      cantos: opciones?.cantos === 'sistema' ? 'sistema' : 'voz',
    };
    const r = opciones?.picaPica;
    const meta = this.config.puntosParaGanar;
    if (this.config.jugadores === 6 && r && Number.isInteger(r.desde) && Number.isInteger(r.hasta)) {
      const desde = Math.max(0, Math.min(r.desde, meta));
      const hasta = Math.max(desde + 1, Math.min(r.hasta, meta));
      this.config.picaPica = { desde, hasta };
    }
    this.roomId = codigoNuevo();
    this.asientos = Array.from({ length: this.config.jugadores }, () => null);
    this.maxClients = this.config.jugadores + 4;

    this.onMessage('empezar', (client) => this.empezar(client));
    this.onMessage('sentarse', (client, asiento: number) => this.sentarse(client, asiento));
    this.onMessage('accion', (client, accion: AccionCliente) => this.accion(client, accion));
  }

  onJoin(client: Client, opciones: Partial<OpcionesUnirse>) {
    if (opciones?.pantalla) {
      // Una pantalla compartida mira la mesa: no ocupa asiento y puede entrar en cualquier momento.
      this.pantallas.add(client.sessionId);
      this.enviar();
      return;
    }
    const nombre = String(opciones?.nombre ?? '').trim().slice(0, 20);
    if (!nombre) throw new ServerError(400, 'Falta tu nombre');

    let i: number;
    if (this.partida) {
      // Con la partida empezada solo se puede volver al lugar propio.
      i = this.asientos.findIndex((a) => a && a.sessionId === null && a.nombre === nombre);
      if (i < 0) throw new ServerError(400, 'La partida ya empezó');
    } else {
      if (this.asientos.some((a) => a?.nombre === nombre)) {
        throw new ServerError(400, 'Ya hay alguien con ese nombre en la mesa');
      }
      i = this.asientos.findIndex((a) => a === null);
      if (i < 0) throw new ServerError(400, 'La mesa está llena');
    }
    this.asientos[i] = { nombre, sessionId: client.sessionId, conectado: true };
    this.anfitrion ??= client.sessionId;
    this.enviar();
  }

  onDrop(client: Client) {
    const a = this.asientoDe(client);
    if (a) a.conectado = false;
    this.enviar();
    this.allowReconnection(client, SEGUNDOS_PARA_RECONECTAR);
  }

  onReconnect(client: Client) {
    const a = this.asientoDe(client);
    if (a) a.conectado = true;
    this.enviar();
  }

  onLeave(client: Client) {
    if (this.pantallas.delete(client.sessionId)) return this.enviar();
    const i = this.indiceDe(client);
    if (i >= 0) {
      if (this.partida) {
        this.asientos[i] = { ...this.asientos[i]!, sessionId: null, conectado: false };
      } else {
        this.asientos[i] = null;
      }
    }
    if (this.anfitrion === client.sessionId) {
      this.anfitrion = this.asientos.find((a) => a?.sessionId)?.sessionId ?? null;
    }
    this.enviar();
  }

  /** Antes de empezar, cada uno puede cambiarse a una silla libre. */
  private sentarse(client: Client, asiento: number) {
    if (this.partida) return this.error(client, 'La partida ya empezó');
    const i = this.indiceDe(client);
    if (i < 0) return this.error(client, 'No estás sentado en la mesa');
    if (!Number.isInteger(asiento) || asiento < 0 || asiento >= this.asientos.length) return this.error(client, 'Lugar inválido');
    if (this.asientos[asiento] !== null) return this.error(client, 'Ese lugar está ocupado');
    this.asientos[asiento] = this.asientos[i]!;
    this.asientos[i] = null;
    this.enviar();
  }

  private empezar(client: Client) {
    if (client.sessionId !== this.anfitrion) return this.error(client, 'Solo quien creó la mesa puede empezar');
    if (this.partida && this.partida.ganador === null) return this.error(client, 'La partida ya está en juego');
    if (this.asientos.some((a) => a === null)) return this.error(client, 'Faltan jugadores');
    const nombres = this.asientos.map((a) => a!.nombre);
    this.partida = crearPartida(this.config, nombres, Math.floor(Math.random() * 2 ** 32));
    this.enviar();
  }

  private accion(client: Client, accion: AccionCliente) {
    if (!this.partida) return this.error(client, 'La partida no empezó');
    const jugador = this.indiceDe(client);
    if (jugador < 0) return this.error(client, 'No estás sentado en la mesa');
    if (typeof accion !== 'object' || accion === null) return this.error(client, 'Acción inválida');
    const completa = { ...accion, jugador } as Accion;
    const r = aplicar(this.partida, completa);
    if (!r.ok) return this.error(client, r.error);
    this.partida = r.partida;
    this.enviar();
  }

  private error(client: Client, mensaje: string) {
    client.send('error', mensaje);
  }

  private indiceDe(client: Client): number {
    return this.asientos.findIndex((a) => a?.sessionId === client.sessionId);
  }

  private asientoDe(client: Client): Asiento | null {
    return this.asientos[this.indiceDe(client)] ?? null;
  }

  /** Manda a cada cliente su versión de la mesa. */
  private enviar() {
    for (const client of this.clients) {
      const i = this.indiceDe(client);
      const yo = i >= 0 ? i : null;
      const info: InfoMesa = {
        codigo: this.roomId,
        config: this.config,
        asientos: this.asientos.map((a) => (a ? { nombre: a.nombre, conectado: a.conectado } : null)),
        yo,
        soyAnfitrion: client.sessionId === this.anfitrion,
        soyPantalla: this.pantallas.has(client.sessionId),
        hayPantalla: this.pantallas.size > 0,
        vista: this.partida ? vistaDe(this.partida, yo) : null,
      };
      client.send('mesa', info);
    }
  }
}
