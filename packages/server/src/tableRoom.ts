// One room per table. The game state lives here and each client only gets its own view.
//
// A table has 6 seats. Newcomers take the first free seat; if there is none,
// they join the audience. Before starting anyone can change seats, stand up or
// sit down. The game is played by those seated (2, 4 or 6), in table order:
// teams alternate.

import { type Client, Room, ServerError } from '@colyseus/core';
import {
  type Action,
  type ClientAction,
  type Config,
  type TableInfo,
  type TableOptions,
  type JoinOptions,
  type Game,
  GAME_POINTS,
  applyAction,
  createGame,
  viewFor,
} from '@truco/engine';

interface Person {
  name: string;
  /** null if they left (the seat is kept so they can come back with the same name). */
  sessionId: string | null;
  connected: boolean;
}

export const SEATS = 6;
const VALID_PLAYER_COUNTS = [2, 4, 6] as const;

/** No letters or digits that look alike (O/0, I/1). */
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const RECONNECT_SECONDS = 300;

export function newCode(len = 4): string {
  return Array.from({ length: len }, () => ALPHABET[Math.floor(Math.random() * ALPHABET.length)]).join('');
}

/** "con flor", "12 y 12", "pica-pica de las 5 malas a las 5 buenas". */
function describeChange(o: Partial<TableOptions>, c: Config): string {
  if (o.pointsToWin) return `${o.pointsToWin / 2} y ${o.pointsToWin / 2}`;
  if (o.noSotas !== undefined) return o.noSotas ? 'sin sotas' : 'con sotas';
  if (o.flor !== undefined) return o.flor ? 'con flor' : 'sin flor';
  if (o.callMode) return o.callMode === 'voice' ? 'puntos declarados' : 'canto declarado';
  if (o.picaPica === null) return 'solo redondo';
  if (o.picaPica && c.picaPica) {
    return `pica-pica de las ${c.picaPica.from} malas a las ${c.picaPica.to - c.pointsToWin / 2} buenas`;
  }
  return 'la configuración';
}

export class TableRoom extends Room {
  config!: Config;
  /**
   * Without a game: the 6 seats (null = free).
   * During a game: only the players, in playing order (the index is the player).
   */
  seats: (Person | null)[] = [];
  audience: Person[] = [];
  hostId: string | null = null;
  game: Game | null = null;
  /** sessionIds of the shared screens. */
  screens = new Set<string>();
  lastChange: { name: string; text: string } | null = null;

  onCreate(options: Partial<TableOptions>) {
    this.config = {
      numPlayers: 6,
      pointsToWin: 30,
      noSotas: true,
      flor: false,
      callMode: 'voice',
      picaPica: { from: 5, to: 20 },
    };
    this.applyOptions(options ?? {});
    this.roomId = newCode();
    this.seats = Array.from({ length: SEATS }, () => null);
    this.maxClients = 40;

    this.onMessage('start', (client) => this.start(client));
    this.onMessage('sit', (client, seat: number) => this.sit(client, seat));
    this.onMessage('standUp', (client) => this.standUp(client));
    this.onMessage('backToLobby', (client) => this.backToLobby(client));
    this.onMessage('configure', (client, options: Partial<TableOptions>) => this.configure(client, options));
    this.onMessage('action', (client, action: ClientAction) => this.action(client, action));
  }

  onJoin(client: Client, options: Partial<JoinOptions>) {
    if (options?.screen) {
      // A shared screen watches the table: it takes no seat and can join at any time.
      this.screens.add(client.sessionId);
      this.sendAction();
      return;
    }
    const name = String(options?.name ?? '').trim().slice(0, 20);
    if (!name) throw new ServerError(400, 'Falta tu nombre');
    const person: Person = { name: name, sessionId: client.sessionId, connected: true };

    // Back to their own seat (they had left with the game in progress).
    const own = this.seats.findIndex((a) => a && a.sessionId === null && a.name === name);
    if (own >= 0) {
      this.seats[own] = person;
    } else {
      const everyone = [...this.seats, ...this.audience];
      if (everyone.some((a) => a?.name === name && a.sessionId !== null)) {
        throw new ServerError(400, 'Ya hay alguien con ese nombre en la mesa');
      }
      this.audience = this.audience.filter((a) => a.name !== name);
      const free = this.game ? -1 : this.seats.findIndex((a) => a === null);
      if (free >= 0) this.seats[free] = person;
      else this.audience.push(person);
    }
    this.hostId ??= client.sessionId;
    this.sendAction();
  }

  onDrop(client: Client) {
    const a = this.personOf(client);
    if (a) a.connected = false;
    this.sendAction();
    this.allowReconnection(client, RECONNECT_SECONDS);
  }

  onReconnect(client: Client) {
    const a = this.personOf(client);
    if (a) a.connected = true;
    this.sendAction();
  }

  onLeave(client: Client) {
    if (this.screens.delete(client.sessionId)) return this.sendAction();
    this.audience = this.audience.filter((a) => a.sessionId !== client.sessionId);
    const i = this.seatIndexOf(client);
    if (i >= 0) {
      if (this.game) {
        this.seats[i] = { ...this.seats[i]!, sessionId: null, connected: false };
      } else {
        this.seats[i] = null;
      }
    }
    if (this.hostId === client.sessionId) {
      this.hostId =
        this.seats.find((a) => a?.sessionId)?.sessionId ?? this.audience.find((a) => a.sessionId)?.sessionId ?? null;
    }
    this.sendAction();
  }

  /** Anyone at the table (seated or watching) adjusts the settings in the lobby; everyone sees them. */
  private configure(client: Client, options: Partial<TableOptions>) {
    const person = this.personOf(client);
    if (!person) return this.error(client, 'No estás en la mesa');
    if (this.game) return this.error(client, 'La configuración se cambia en la sala, antes de empezar');
    if (typeof options !== 'object' || options === null) return this.error(client, 'Opciones inválidas');
    this.applyOptions(options);
    this.lastChange = { name: person.name, text: describeChange(options, this.config) };
    this.sendAction();
  }

  /** Applies only the options that are present and valid. */
  private applyOptions(o: Partial<TableOptions>) {
    const c = this.config;
    const previousHalf = c.pointsToWin / 2;
    const points = GAME_POINTS.find((x) => x === o.pointsToWin);
    if (points) c.pointsToWin = points;
    if (typeof o.noSotas === 'boolean') c.noSotas = o.noSotas;
    if (typeof o.flor === 'boolean') c.flor = o.flor;
    if (o.callMode === 'voice' || o.callMode === 'buttons') c.callMode = o.callMode;
    const target = c.pointsToWin;
    const half = target / 2;
    if (o.picaPica === null) c.picaPica = null;
    else if (o.picaPica && Number.isInteger(o.picaPica.from) && Number.isInteger(o.picaPica.to)) {
      const from = Math.max(0, Math.min(o.picaPica.from, half));
      const to = Math.max(half + 1, Math.min(o.picaPica.to, target));
      c.picaPica = { from: from, to: to };
    } else if (c.picaPica && points) {
      // The game length changed: keep the range in malas and buenas.
      const from = Math.min(c.picaPica.from, half);
      const buenas = Math.min(c.picaPica.to - previousHalf, half);
      c.picaPica = { from: from, to: half + Math.max(1, buenas) };
    }
  }

  /** Before starting: sit on a free seat (from the audience or moving seats). */
  private sit(client: Client, seat: number) {
    if (this.game) return this.error(client, 'La partida ya empezó');
    if (!Number.isInteger(seat) || seat < 0 || seat >= SEATS) return this.error(client, 'Lugar inválido');
    if (this.seats[seat] !== null) return this.error(client, 'Ese lugar está ocupado');
    const i = this.seatIndexOf(client);
    if (i >= 0) {
      this.seats[seat] = this.seats[i]!;
      this.seats[i] = null;
    } else {
      const person = this.audience.find((a) => a.sessionId === client.sessionId);
      if (!person) return this.error(client, 'No estás en la mesa');
      this.audience = this.audience.filter((a) => a !== person);
      this.seats[seat] = person;
    }
    this.sendAction();
  }

  /** Before starting: leave the seat and watch. */
  private standUp(client: Client) {
    if (this.game) return this.error(client, 'La partida ya empezó');
    const i = this.seatIndexOf(client);
    if (i < 0) return;
    this.audience.push(this.seats[i]!);
    this.seats[i] = null;
    this.sendAction();
  }

  private start(client: Client) {
    if (client.sessionId !== this.hostId) return this.error(client, 'Solo quien creó la mesa puede empezar');
    if (this.game && this.game.winner === null) return this.error(client, 'La partida ya está en juego');
    const seated = this.seats.filter((a): a is Person => a !== null);
    const n = seated.length;
    if (!(VALID_PLAYER_COUNTS as readonly number[]).includes(n)) {
      return this.error(client, 'Para empezar tiene que haber 2, 4 o 6 sentados');
    }
    // Played in table order, skipping empty seats.
    this.seats = seated;
    const config: Config = { ...this.config, numPlayers: n as Config['numPlayers'] };
    if (n !== 6) config.picaPica = null;
    this.game = createGame(config, seated.map((a) => a.name), Math.floor(Math.random() * 2 ** 32));
    this.sendAction();
  }

  /** With the game over: back to the lobby to change seats or let more people in. */
  private backToLobby(client: Client) {
    if (client.sessionId !== this.hostId) return this.error(client, 'Solo quien creó la mesa puede volver a la sala');
    if (!this.game || this.game.winner === null) return this.error(client, 'La partida no terminó');
    const present = this.seats.filter((a): a is Person => a !== null && a.sessionId !== null);
    this.game = null;
    this.seats = Array.from({ length: SEATS }, (_, i) => present[i] ?? null);
    this.sendAction();
  }

  private action(client: Client, action: ClientAction) {
    if (!this.game) return this.error(client, 'La partida no empezó');
    const player = this.seatIndexOf(client);
    if (player < 0) return this.error(client, 'Estás mirando: no jugás esta partida');
    if (typeof action !== 'object' || action === null) return this.error(client, 'Acción inválida');
    const full = { ...action, player: player } as Action;
    const r = applyAction(this.game, full);
    if (!r.ok) return this.error(client, r.error);
    this.game = r.game;
    this.sendAction();
  }

  private error(client: Client, message: string) {
    client.send('error', message);
  }

  private seatIndexOf(client: Client): number {
    return this.seats.findIndex((a) => a?.sessionId === client.sessionId);
  }

  private personOf(client: Client): Person | null {
    return (
      this.seats[this.seatIndexOf(client)] ?? this.audience.find((a) => a.sessionId === client.sessionId) ?? null
    );
  }

  /** Sends each client its own version of the table. */
  private sendAction() {
    const config = this.game ? this.game.config : this.config;
    for (const client of this.clients) {
      const i = this.seatIndexOf(client);
      const me = i >= 0 ? i : null;
      const info: TableInfo = {
        code: this.roomId,
        config,
        seats: this.seats.map((a) => (a ? { name: a.name, connected: a.connected } : null)),
        audience: this.audience.map((a) => ({ name: a.name, connected: a.connected })),
        me: me,
        isHost: client.sessionId === this.hostId,
        lastChange: this.game ? null : this.lastChange,
        isScreen: this.screens.has(client.sessionId),
        isAudience: this.audience.some((a) => a.sessionId === client.sessionId),
        hasScreen: this.screens.size > 0,
        view: this.game ? viewFor(this.game, me) : null,
      };
      client.send('table', info);
    }
  }
}
