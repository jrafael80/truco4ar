// Seeded pseudo-random generator (mulberry32): the same seed gives the same game.

/** Returns [number in 0..1, new generator state]. */
export function next(status: number): [number, number] {
  const s = (status + 0x6d2b79f5) >>> 0;
  let t = s;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const r = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return [r, s];
}

/** Shuffles (Fisher-Yates) without changing the original array. */
export function shuffle<T>(items: readonly T[], status: number): [T[], number] {
  const copy = [...items];
  let s = status;
  for (let i = copy.length - 1; i > 0; i--) {
    let r: number;
    [r, s] = next(s);
    const j = Math.floor(r * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return [copy, s];
}
