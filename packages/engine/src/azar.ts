// Generador pseudoaleatorio con semilla (mulberry32): la misma semilla da la misma partida.

/** Devuelve [número en 0..1, nuevo estado del generador]. */
export function siguiente(estado: number): [number, number] {
  const s = (estado + 0x6d2b79f5) >>> 0;
  let t = s;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const r = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return [r, s];
}

/** Mezcla (Fisher-Yates) sin modificar el arreglo original. */
export function mezclar<T>(items: readonly T[], estado: number): [T[], number] {
  const copia = [...items];
  let s = estado;
  for (let i = copia.length - 1; i > 0; i--) {
    let r: number;
    [r, s] = siguiente(s);
    const j = Math.floor(r * (i + 1));
    [copia[i], copia[j]] = [copia[j]!, copia[i]!];
  }
  return [copia, s];
}
