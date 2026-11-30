import { describe, expect, it } from 'vitest';
import { type Carta, type Numero, type Palo, crearMazo, tanto, valorTruco } from './cartas.ts';

const c = (numero: Numero, palo: Palo): Carta => ({ numero, palo });

describe('mazo', () => {
  it('tiene 40 cartas distintas', () => {
    const mazo = crearMazo();
    expect(mazo).toHaveLength(40);
    expect(new Set(mazo.map((x) => `${x.numero}-${x.palo}`)).size).toBe(40);
  });

  it('sin sotas tiene 36 y ningún 10', () => {
    const mazo = crearMazo(true);
    expect(mazo).toHaveLength(36);
    expect(mazo.some((x) => x.numero === 10)).toBe(false);
  });
});

describe('jerarquía del truco', () => {
  const orden: Carta[][] = [
    [c(1, 'espada')],
    [c(1, 'basto')],
    [c(7, 'espada')],
    [c(7, 'oro')],
    [c(3, 'espada'), c(3, 'basto'), c(3, 'oro'), c(3, 'copa')],
    [c(2, 'espada'), c(2, 'copa')],
    [c(1, 'oro'), c(1, 'copa')],
    [c(12, 'espada'), c(12, 'oro')],
    [c(11, 'basto')],
    [c(10, 'copa')],
    [c(7, 'basto'), c(7, 'copa')],
    [c(6, 'oro')],
    [c(5, 'espada')],
    [c(4, 'basto'), c(4, 'copa')],
  ];

  it('respeta el orden de mayor a menor', () => {
    for (let i = 0; i < orden.length - 1; i++) {
      expect(valorTruco(orden[i]![0]!)).toBeGreaterThan(valorTruco(orden[i + 1]![0]!));
    }
  });

  it('las cartas del mismo nivel empatan', () => {
    for (const nivel of orden) {
      const valores = new Set(nivel.map(valorTruco));
      expect(valores.size).toBe(1);
    }
  });
});

describe('tanto', () => {
  it.each([
    [[c(7, 'espada'), c(6, 'espada'), c(1, 'oro')], 33],
    [[c(12, 'oro'), c(5, 'oro'), c(3, 'copa')], 25],
    [[c(12, 'basto'), c(11, 'basto'), c(10, 'basto')], 20],
    [[c(7, 'oro'), c(4, 'copa'), c(12, 'espada')], 7],
    [[c(7, 'copa'), c(6, 'copa'), c(5, 'copa')], 33],
    [[c(12, 'oro'), c(11, 'copa'), c(10, 'espada')], 0],
    [[c(1, 'espada'), c(1, 'basto'), c(2, 'basto')], 23],
  ])('%j vale %i', (cartas, esperado) => {
    expect(tanto(cartas)).toBe(esperado);
  });
});
