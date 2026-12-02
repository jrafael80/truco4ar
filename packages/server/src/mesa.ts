// Una sala por mesa. El estado del juego vive acá y a cada cliente se le manda solo su vista.
//
// La mesa tiene 6 sillas. Quien entra se sienta en la primera libre; si no hay,
// queda en la audiencia. Antes de empezar cada uno puede cambiar de silla,
// pararse o sentarse. Se juega con los sentados (2, 4 o 6), en el orden de la
// mesa: los equipos quedan alternados.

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

interface Persona {
  nombre: string;
  /** null si se fue (su lugar queda para que vuelva con el mismo nombre). */
  sessionId: string | null;
  conectado: boolean;
}

export const SILLAS = 6;
const JUGADORES_VALIDOS = [2, 4, 6] as const;

/** Sin letras ni números que se confundan (O/0, I/1). */
const ALFABETO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const SEGUNDOS_PARA_RECONECTAR = 300;

export function codigoNuevo(largo = 4): string {
  return Array.from({ length: largo }, () => ALFABETO[Math.floor(Math.random() * ALFABETO.length)]).join('');
}

/** "con flor", "12 y 12", "pica-pica de las 5 malas a las 5 buenas". */
function describirCambio(o: Partial<OpcionesMesa>, c: Config): string {
  if (o.pointsToWin) return `${o.pointsToWin / 2} y ${o.pointsToWin / 2}`;
  if (o.sinSotas !== undefined) return o.sinSotas ? 'sin sotas' : 'con sotas';
  if (o.flor !== undefined) return o.flor ? 'con flor' : 'sin flor';
  if (o.cantos) return o.cantos === 'voz' ? 'puntos declarados' : 'canto declarado';
  if (o.picaPica === null) return 'solo redondo';
  if (o.picaPica && c.picaPica) {
    return `pica-pica de las ${c.picaPica.desde} malas a las ${c.picaPica.hasta - c.puntosParaGanar / 2} buenas`;
  }
  return 'la configuración';
}

export class MesaRoom extends Room {
  config!: Config;
  /**
   * Sin partida: las 6 sillas (null = libre).
   * Con partida: solo los que juegan, en orden de juego (el índice es el jugador).
   */
  asientos: (Persona | null)[] = [];
  audiencia: Persona[] = [];
  anfitrion: string | null = null;
  partida: Partida | null = null;
  /** sessionIds de las pantallas compartidas. */
  pantallas = new Set<string>();
  ultimoCambio: { nombre: string; texto: string } | null = null;

  onCreate(opciones: Partial<OpcionesMesa>) {
    this.config = {
      numPlayers: 6,
      puntosParaGanar: 30,
      sinSotas: true,
      flor: false,
      cantos: 'voz',
      picaPica: { desde: 5, hasta: 20 },
    };
    this.configurarCon(opciones ?? {});
    this.roomId = codigoNuevo();
    this.asientos = Array.from({ length: SILLAS }, () => null);
    this.maxClients = 40;

    this.onMessage('empezar', (client) => this.empezar(client));
    this.onMessage('sentarse', (client, asiento: number) => this.sentarse(client, asiento));
    this.onMessage('pararse', (client) => this.pararse(client));
    this.onMessage('volverASala', (client) => this.volverASala(client));
    this.onMessage('configurar', (client, opciones: Partial<OpcionesMesa>) => this.configurar(client, opciones));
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
    const persona: Persona = { nombre, sessionId: client.sessionId, conectado: true };

    // Volver al lugar propio (se había ido con la partida empezada).
    const propio = this.asientos.findIndex((a) => a && a.sessionId === null && a.nombre === nombre);
    if (propio >= 0) {
      this.asientos[propio] = persona;
    } else {
      const todos = [...this.asientos, ...this.audiencia];
      if (todos.some((a) => a?.nombre === nombre && a.sessionId !== null)) {
        throw new ServerError(400, 'Ya hay alguien con ese nombre en la mesa');
      }
      this.audiencia = this.audiencia.filter((a) => a.nombre !== nombre);
      const libre = this.partida ? -1 : this.asientos.findIndex((a) => a === null);
      if (libre >= 0) this.asientos[libre] = persona;
      else this.audiencia.push(persona);
    }
    this.anfitrion ??= client.sessionId;
    this.enviar();
  }

  onDrop(client: Client) {
    const a = this.personaDe(client);
    if (a) a.conectado = false;
    this.enviar();
    this.allowReconnection(client, SEGUNDOS_PARA_RECONECTAR);
  }

  onReconnect(client: Client) {
    const a = this.personaDe(client);
    if (a) a.conectado = true;
    this.enviar();
  }

  onLeave(client: Client) {
    if (this.pantallas.delete(client.sessionId)) return this.enviar();
    this.audiencia = this.audiencia.filter((a) => a.sessionId !== client.sessionId);
    const i = this.indiceDe(client);
    if (i >= 0) {
      if (this.partida) {
        this.asientos[i] = { ...this.asientos[i]!, sessionId: null, conectado: false };
      } else {
        this.asientos[i] = null;
      }
    }
    if (this.anfitrion === client.sessionId) {
      this.anfitrion =
        this.asientos.find((a) => a?.sessionId)?.sessionId ?? this.audiencia.find((a) => a.sessionId)?.sessionId ?? null;
    }
    this.enviar();
  }

  /** Cualquiera en la mesa (sentado o mirando) ajusta la configuración en la sala de espera; todos la ven. */
  private configurar(client: Client, opciones: Partial<OpcionesMesa>) {
    const persona = this.personaDe(client);
    if (!persona) return this.error(client, 'No estás en la mesa');
    if (this.partida) return this.error(client, 'La configuración se cambia en la sala, antes de empezar');
    if (typeof opciones !== 'object' || opciones === null) return this.error(client, 'Opciones inválidas');
    this.configurarCon(opciones);
    this.ultimoCambio = { nombre: persona.nombre, texto: describirCambio(opciones, this.config) };
    this.enviar();
  }

  /** Aplica solo las opciones que vienen y son válidas. */
  private configurarCon(o: Partial<OpcionesMesa>) {
    const c = this.config;
    const anteriorMitad = c.puntosParaGanar / 2;
    const puntos = PUNTOS_PARTIDA.find((x) => x === o.pointsToWin);
    if (puntos) c.puntosParaGanar = puntos;
    if (typeof o.sinSotas === 'boolean') c.sinSotas = o.sinSotas;
    if (typeof o.flor === 'boolean') c.flor = o.flor;
    if (o.cantos === 'voz' || o.cantos === 'sistema') c.cantos = o.cantos;
    const meta = c.puntosParaGanar;
    const mitad = meta / 2;
    if (o.picaPica === null) c.picaPica = null;
    else if (o.picaPica && Number.isInteger(o.picaPica.desde) && Number.isInteger(o.picaPica.hasta)) {
      const desde = Math.max(0, Math.min(o.picaPica.desde, mitad));
      const hasta = Math.max(mitad + 1, Math.min(o.picaPica.hasta, meta));
      c.picaPica = { desde, hasta };
    } else if (c.picaPica && puntos) {
      // Cambió la partida: el rango se mantiene en malas y buenas.
      const desde = Math.min(c.picaPica.desde, mitad);
      const buenas = Math.min(c.picaPica.hasta - anteriorMitad, mitad);
      c.picaPica = { desde, hasta: mitad + Math.max(1, buenas) };
    }
  }

  /** Antes de empezar: sentarse en una silla libre (desde la audiencia o cambiándose de silla). */
  private sentarse(client: Client, asiento: number) {
    if (this.partida) return this.error(client, 'La partida ya empezó');
    if (!Number.isInteger(asiento) || asiento < 0 || asiento >= SILLAS) return this.error(client, 'Lugar inválido');
    if (this.asientos[asiento] !== null) return this.error(client, 'Ese lugar está ocupado');
    const i = this.indiceDe(client);
    if (i >= 0) {
      this.asientos[asiento] = this.asientos[i]!;
      this.asientos[i] = null;
    } else {
      const persona = this.audiencia.find((a) => a.sessionId === client.sessionId);
      if (!persona) return this.error(client, 'No estás en la mesa');
      this.audiencia = this.audiencia.filter((a) => a !== persona);
      this.asientos[asiento] = persona;
    }
    this.enviar();
  }

  /** Antes de empezar: dejar la silla y pasar a mirar. */
  private pararse(client: Client) {
    if (this.partida) return this.error(client, 'La partida ya empezó');
    const i = this.indiceDe(client);
    if (i < 0) return;
    this.audiencia.push(this.asientos[i]!);
    this.asientos[i] = null;
    this.enviar();
  }

  private empezar(client: Client) {
    if (client.sessionId !== this.anfitrion) return this.error(client, 'Solo quien creó la mesa puede empezar');
    if (this.partida && this.partida.ganador === null) return this.error(client, 'La partida ya está en juego');
    const sentados = this.asientos.filter((a): a is Persona => a !== null);
    const n = sentados.length;
    if (!(JUGADORES_VALIDOS as readonly number[]).includes(n)) {
      return this.error(client, 'Para empezar tiene que haber 2, 4 o 6 sentados');
    }
    // Se juega en el orden de la mesa, sin las sillas vacías.
    this.asientos = sentados;
    const config: Config = { ...this.config, numPlayers: n as Config['numPlayers'] };
    if (n !== 6) config.picaPica = null;
    this.partida = crearPartida(config, sentados.map((a) => a.nombre), Math.floor(Math.random() * 2 ** 32));
    this.enviar();
  }

  /** Con la partida terminada: volver a la sala para cambiar de lugar o sumar gente. */
  private volverASala(client: Client) {
    if (client.sessionId !== this.anfitrion) return this.error(client, 'Solo quien creó la mesa puede volver a la sala');
    if (!this.partida || this.partida.ganador === null) return this.error(client, 'La partida no terminó');
    const presentes = this.asientos.filter((a): a is Persona => a !== null && a.sessionId !== null);
    this.partida = null;
    this.asientos = Array.from({ length: SILLAS }, (_, i) => presentes[i] ?? null);
    this.enviar();
  }

  private accion(client: Client, accion: AccionCliente) {
    if (!this.partida) return this.error(client, 'La partida no empezó');
    const jugador = this.indiceDe(client);
    if (jugador < 0) return this.error(client, 'Estás mirando: no jugás esta partida');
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

  private personaDe(client: Client): Persona | null {
    return (
      this.asientos[this.indiceDe(client)] ?? this.audiencia.find((a) => a.sessionId === client.sessionId) ?? null
    );
  }

  /** Manda a cada cliente su versión de la mesa. */
  private enviar() {
    const config = this.partida ? this.partida.config : this.config;
    for (const client of this.clients) {
      const i = this.indiceDe(client);
      const yo = i >= 0 ? i : null;
      const info: InfoMesa = {
        codigo: this.roomId,
        config,
        asientos: this.asientos.map((a) => (a ? { nombre: a.nombre, conectado: a.conectado } : null)),
        audiencia: this.audiencia.map((a) => ({ nombre: a.nombre, conectado: a.conectado })),
        yo,
        soyAnfitrion: client.sessionId === this.anfitrion,
        ultimoCambio: this.partida ? null : this.ultimoCambio,
        soyPantalla: this.pantallas.has(client.sessionId),
        soyAudiencia: this.audiencia.some((a) => a.sessionId === client.sessionId),
        hayPantalla: this.pantallas.size > 0,
        vista: this.partida ? vistaDe(this.partida, yo) : null,
      };
      client.send('mesa', info);
    }
  }
}
