// Messages between the server and the web app. Types only.

import type { Action, Config } from './types.ts';
import type { View } from './view.ts';

/** What the server sends each client (message "table") whenever something changes. */
export interface TableInfo {
  code: string;
  config: Config;
  /** Before starting: the 6 seats (null if free). During a game: the players, in order (the index is the player). */
  seats: ({ name: string; connected: boolean } | null)[];
  /** My seat, or null if I watch (audience or shared screen). */
  me: number | null;
  /** People watching without playing. */
  audience: { name: string; connected: boolean }[];
  isAudience: boolean;
  isHost: boolean;
  /** Last settings change in the lobby: who and what. */
  lastChange: { name: string; text: string } | null;
  /** This client is a shared screen (TV, tablet): it sees the table, it has no hand. */
  isScreen: boolean;
  /** At least one shared screen is connected: phones can show only the hand. */
  hasScreen: boolean;
  /** null while waiting for players. */
  view: View | null;
}

/** Table options: created with defaults and adjusted in the lobby (message "configure"). */
export interface TableOptions {
  pointsToWin: Config['pointsToWin'];
  /** 'voice' (default): calls are made out loud and points are recorded at the end of each hand. */
  callMode?: Config['callMode'];
  noSotas?: boolean;
  flor?: boolean;
  /** Only with 6: score range in which pica-pica is played. */
  picaPica?: Config['picaPica'];
}

/** Options when joining a table. */
export interface JoinOptions {
  name?: string;
  /** Join as a shared screen, without a seat. */
  screen?: boolean;
}

/** Action sent by a player: the server fills in who makes it. */
export type ClientAction = Action extends infer A
  ? A extends { player: number }
    ? Omit<A, 'player'>
    : A
  : never;
