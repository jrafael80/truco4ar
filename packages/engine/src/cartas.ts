// Baraja española de 40 cartas, jerarquía del truco y tanto del envido.

export type Palo = 'espada' | 'basto' | 'oro' | 'copa';
export type Numero = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 10 | 11 | 12;

export interface Carta {
  palo: Palo;
  numero: Numero;
}

export const PALOS: readonly Palo[] = ['espada', 'basto', 'oro', 'copa'];
export const NUMEROS: readonly Numero[] = [1, 2, 3, 4, 5, 6, 7, 10, 11, 12];

/** 40 cartas (sin 8 ni 9). Sin sotas, 36: se sacan los 10 porque valen poco. */
export function crearMazo(sinSotas = false): Carta[] {
  const numeros = sinSotas ? NUMEROS.filter((n) => n !== 10) : NUMEROS;
  return PALOS.flatMap((palo) => numeros.map((numero) => ({ palo, numero })));
}

export function mismaCarta(a: Carta, b: Carta): boolean {
  return a.palo === b.palo && a.numero === b.numero;
}

/** Valor de la carta para el truco: más alto gana. Cartas del mismo valor empatan. */
export function valorTruco(c: Carta): number {
  if (c.numero === 1 && c.palo === 'espada') return 14;
  if (c.numero === 1 && c.palo === 'basto') return 13;
  if (c.numero === 7 && c.palo === 'espada') return 12;
  if (c.numero === 7 && c.palo === 'oro') return 11;
  switch (c.numero) {
    case 3: return 10;
    case 2: return 9;
    case 1: return 8; // anchos falsos: oro y copa
    case 12: return 7;
    case 11: return 6;
    case 10: return 5;
    case 7: return 4; // bastos y copas
    case 6: return 3;
    case 5: return 2;
    case 4: return 1;
  }
}

/** Valor de la carta para el envido: figuras valen 0. */
export function valorEnvido(c: Carta): number {
  return c.numero >= 10 ? 0 : c.numero;
}

/** Tanto de una mano de cartas (las 3 repartidas). */
export function tanto(cartas: readonly Carta[]): number {
  let mejor = 0;
  for (const palo of PALOS) {
    const valores = cartas
      .filter((c) => c.palo === palo)
      .map(valorEnvido)
      .sort((a, b) => b - a);
    if (valores.length >= 2) {
      mejor = Math.max(mejor, 20 + valores[0]! + valores[1]!);
    }
  }
  if (mejor > 0) return mejor;
  return Math.max(0, ...cartas.map(valorEnvido));
}

/** Flor: las tres cartas del mismo palo. */
export function tieneFlor(cartas: readonly Carta[]): boolean {
  return cartas.length === 3 && cartas.every((c) => c.palo === cartas[0]!.palo);
}

/** Tanto de la flor: 20 más las tres cartas (figuras 0). null si no hay flor. */
export function tantoFlor(cartas: readonly Carta[]): number | null {
  return tieneFlor(cartas) ? 20 + cartas.reduce((s, c) => s + valorEnvido(c), 0) : null;
}

const NOMBRE_NUMERO: Record<Numero, string> = {
  1: '1', 2: '2', 3: '3', 4: '4', 5: '5', 6: '6', 7: '7',
  10: 'sota', 11: 'caballo', 12: 'rey',
};
const NOMBRE_PALO: Record<Palo, string> = {
  espada: 'espadas', basto: 'bastos', oro: 'oros', copa: 'copas',
};

export function nombreCarta(c: Carta): string {
  return `${NOMBRE_NUMERO[c.numero]} de ${NOMBRE_PALO[c.palo]}`;
}
