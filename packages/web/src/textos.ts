import type { CantoEnvido, CantoFlor, Carta, Evento, MotivoFin, Vista } from '@truco/engine';
import { nombreCarta } from '@truco/engine';

/** "el 4 de espadas", "la sota de copas". */
function conArticulo(c: Carta): string {
  return `${c.numero === 10 ? 'la' : 'el'} ${nombreCarta(c)}`;
}

/** "15 y 15": la partida siempre va en malas y buenas. */
export function textoPartida(total: number): string {
  return `${total / 2} y ${total / 2}`;
}

/** "7 malas", "3 buenas". */
export function malasBuenas(puntos: number, total: number): string {
  const mitad = total / 2;
  if (puntos === 0) return 'sin puntos';
  if (puntos <= mitad) return `${puntos} ${puntos === 1 ? 'mala' : 'malas'}`;
  const b = Math.min(puntos, total) - mitad;
  return `${b} ${b === 1 ? 'buena' : 'buenas'}`;
}

export const NOMBRE_TRUCO = { 1: 'Truco', 2: 'Retruco', 3: 'Vale cuatro' } as const;
export const CANTO_TRUCO = { 1: '¡Truco!', 2: '¡Quiero retruco!', 3: '¡Quiero vale cuatro!' } as const;

export const NOMBRE_ENVIDO: Record<CantoEnvido, string> = {
  envido: 'Envido',
  realEnvido: 'Real envido',
  faltaEnvido: 'Falta envido',
};

export const NOMBRE_FLOR: Record<CantoFlor, string> = {
  flor: 'Flor',
  contraflor: 'Contraflor',
  contraflorAlResto: 'Contraflor al resto',
};

const MOTIVO: Record<MotivoFin, string> = {
  bazas: 'por las bazas',
  noQuiero: 'porque no se quiso',
  mazo: 'porque se fueron al mazo',
  finPartida: 'y con eso termina la partida',
  anotado: '',
  picaPica: 'en el pica-pica',
};

export function textoEvento(e: Evento, v: Vista): string | null {
  const n = (j: number) => v.jugadores[j]?.nombre ?? '?';
  switch (e.tipo) {
    case 'carta':
      return `${n(e.jugador)} tiró ${conArticulo(e.carta)}`;
    case 'truco':
      return `${n(e.jugador)}: ${CANTO_TRUCO[e.nivel]}`;
    case 'envido':
      return `${n(e.jugador)}: ¡${NOMBRE_ENVIDO[e.canto]}!`;
    case 'flor':
      return `${n(e.jugador)}: ¡${NOMBRE_FLOR[e.canto]}!`;
    case 'florResuelta':
      return null;
    case 'respuesta':
      if (e.a === 'flor' && !e.quiero) return `${n(e.jugador)}: Con flor me achico`;
      return `${n(e.jugador)}: ${e.quiero ? '¡Quiero!' : 'No quiero'}`;
    case 'mazo':
      return `${n(e.jugador)} se fue al mazo`;
    case 'envidoResuelto':
      return null;
    case 'baza':
      return null;
    case 'finMano':
      return null;
    case 'cierre':
      return `${n(e.jugador)} dio por terminada la mano`;
    case 'anotado':
      return `${n(e.jugador)} anotó los puntos`;
  }
}

export function textoFinMano(v: Vista, miEquipo: 0 | 1): string {
  const fin = v.mano.fin;
  if (!fin) return '';
  const quien = fin.ganador === miEquipo ? 'Ganamos' : 'Ganaron ellos';
  if (fin.motivo === 'finPartida') return `${quien} el envido ${MOTIVO.finPartida}`;
  const puntos = fin.puntos === 1 ? '1 punto' : `${fin.puntos} puntos`;
  return `${quien} la mano: ${puntos} ${MOTIVO[fin.motivo]}`;
}

export function textoEnvido(v: Vista, miEquipo: 0 | 1): string | null {
  const r = v.mano.envido.resultado;
  if (!r) return null;
  const quien = r.ganador === miEquipo ? 'Ganamos' : 'Ganaron ellos';
  const puntos = r.puntos === 1 ? '1 punto' : `${r.puntos} puntos`;
  if (!r.querido) return `Envido no querido: ${quien.toLowerCase()} ${puntos}`;
  const tantos = r.tantos!.map((t, j) => `${v.jugadores[j]?.nombre} ${t}`).join(', ');
  return `Envido: ${quien.toLowerCase()} ${puntos} (${tantos})`;
}

export function textoFlor(v: Vista, miEquipo: 0 | 1): string | null {
  const r = v.mano.flor?.resultado;
  if (!r) return null;
  const quien = r.ganador === miEquipo ? 'ganamos' : 'ganaron ellos';
  if (!r.querido) return `Flor: ${quien} ${r.puntos} puntos`;
  const tantos = r.tantos!
    .map((t, j) => (t === null ? null : `${v.jugadores[j]?.nombre} ${t}`))
    .filter(Boolean)
    .join(', ');
  return `Flor: ${quien} ${r.puntos} puntos (${tantos})`;
}

/** "Nosotros: mano 2, envido 2." (y lo del otro equipo, si sumó algo) */
export function textoAnotacion(v: Vista, nombreEquipo: (eq: 0 | 1) => string): string | null {
  const a = v.mano.anotacion;
  if (!a) return null;
  const juegos = [
    ['mano', a.truco],
    ['envido', a.envido],
    ['flor', a.flor],
  ] as const;
  // El equipo que ganó la mano primero; el que no sumó nada no se nombra.
  const primero = a.truco[0] > 0 ? 0 : 1;
  return ([primero, (1 - primero) as 0 | 1] as const)
    .map((eq) => {
      const partes = juegos.filter(([, p]) => p[eq] > 0).map(([n, p]) => `${n} ${p[eq]}`);
      if (partes.length === 0) return null;
      const quien = nombreEquipo(eq);
      return `${quien.charAt(0).toUpperCase()}${quien.slice(1)}: ${partes.join(', ')}.`;
    })
    .filter(Boolean)
    .join(' ');
}
