import type { EnvidoCall, FlorCall, Card, GameEvent, EndReason, View } from '@truco/engine';
import { cardName } from '@truco/engine';

/** "el 4 de espadas", "la sota de copas". */
function withArticle(c: Card): string {
  return `${c.number === 10 ? 'la' : 'el'} ${cardName(c)}`;
}

/** "15 y 15": the game always goes in malas and buenas. */
export function gameLengthText(total: number): string {
  return `${total / 2} y ${total / 2}`;
}

/** "7 malas", "3 buenas". */
export function scoreLabel(points: number, total: number): string {
  const half = total / 2;
  if (points === 0) return 'sin puntos';
  if (points <= half) return `${points} ${points === 1 ? 'mala' : 'malas'}`;
  const b = Math.min(points, total) - half;
  return `${b} ${b === 1 ? 'buena' : 'buenas'}`;
}

export const TRUCO_NAME = { 1: 'Truco', 2: 'Retruco', 3: 'Vale cuatro' } as const;
export const TRUCO_SHOUT = { 1: '¡Truco!', 2: '¡Quiero retruco!', 3: '¡Quiero vale cuatro!' } as const;

export const ENVIDO_NAME: Record<EnvidoCall, string> = {
  envido: 'Envido',
  realEnvido: 'Real envido',
  faltaEnvido: 'Falta envido',
};

export const FLOR_NAME: Record<FlorCall, string> = {
  flor: 'Flor',
  contraflor: 'Contraflor',
  contraflorAlResto: 'Contraflor al resto',
};

const REASON: Record<EndReason, string> = {
  tricks: 'por las bazas',
  declined: 'porque no se quiso',
  fold: 'porque se fueron al mazo',
  gameOver: 'y con eso termina la partida',
  scored: '',
  picaPica: 'en el pica-pica',
};

export function eventText(e: GameEvent, v: View): string | null {
  const n = (j: number) => v.players[j]?.name ?? '?';
  switch (e.kind) {
    case 'card':
      return `${n(e.player)} tiró ${withArticle(e.card)}`;
    case 'truco':
      return `${n(e.player)}: ${TRUCO_SHOUT[e.level]}`;
    case 'envido':
      return `${n(e.player)}: ¡${ENVIDO_NAME[e.call]}!`;
    case 'flor':
      return `${n(e.player)}: ¡${FLOR_NAME[e.call]}!`;
    case 'florResolved':
      return null;
    case 'response':
      if (e.a === 'flor' && !e.accept) return `${n(e.player)}: Con flor me achico`;
      return `${n(e.player)}: ${e.accept ? '¡Quiero!' : 'No quiero'}`;
    case 'fold':
      return `${n(e.player)} se fue al mazo`;
    case 'envidoResolved':
      return null;
    case 'trick':
      return null;
    case 'handEnd':
      return null;
    case 'close':
      return `${n(e.player)} dio por terminada la mano`;
    case 'scored':
      return `${n(e.player)} anotó los puntos`;
  }
}

export function handEndText(v: View, myTeam: 0 | 1): string {
  const end = v.hand.end;
  if (!end) return '';
  const who = end.winner === myTeam ? 'Ganamos' : 'Ganaron ellos';
  if (end.reason === 'gameOver') return `${who} el envido ${REASON.gameOver}`;
  const points = end.points === 1 ? '1 punto' : `${end.points} puntos`;
  return `${who} la mano: ${points} ${REASON[end.reason]}`;
}

export function envidoText(v: View, myTeam: 0 | 1): string | null {
  const r = v.hand.envido.result;
  if (!r) return null;
  const who = r.winner === myTeam ? 'Ganamos' : 'Ganaron ellos';
  const points = r.points === 1 ? '1 punto' : `${r.points} puntos`;
  if (!r.accepted) return `Envido no querido: ${who.toLowerCase()} ${points}`;
  const tantos = r.tantos!.map((t, j) => `${v.players[j]?.name} ${t}`).join(', ');
  return `Envido: ${who.toLowerCase()} ${points} (${tantos})`;
}

export function florText(v: View, myTeam: 0 | 1): string | null {
  const r = v.hand.flor?.result;
  if (!r) return null;
  const who = r.winner === myTeam ? 'ganamos' : 'ganaron ellos';
  if (!r.accepted) return `Flor: ${who} ${r.points} puntos`;
  const tantos = r.tantos!
    .map((t, j) => (t === null ? null : `${v.players[j]?.name} ${t}`))
    .filter(Boolean)
    .join(', ');
  return `Flor: ${who} ${r.points} puntos (${tantos})`;
}

/** "Nosotros: mano 2, envido 2." (and the other team's points, if any) */
export function scoreEntryText(v: View, teamName: (eq: 0 | 1) => string): string | null {
  const a = v.hand.scoreEntry;
  if (!a) return null;
  const rows = [
    ['mano', a.truco],
    ['envido', a.envido],
    ['flor', a.flor],
  ] as const;
  // The team that won the hand first; a team that scored nothing is left out.
  const firstTeam = a.truco[0] > 0 ? 0 : 1;
  return ([firstTeam, (1 - firstTeam) as 0 | 1] as const)
    .map((eq) => {
      const parts = rows.filter(([, p]) => p[eq] > 0).map(([n, p]) => `${n} ${p[eq]}`);
      if (parts.length === 0) return null;
      const who = teamName(eq);
      return `${who.charAt(0).toUpperCase()}${who.slice(1)}: ${parts.join(', ')}.`;
    })
    .filter(Boolean)
    .join(' ');
}
