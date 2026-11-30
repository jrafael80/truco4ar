// Los puntos con palitos, como se anotan en el papel. Siempre 3 grupos para las
// malas y 3 para las buenas:
//   a 15 y 15: grupos de 5, un cuadrado con la diagonal;
//   a 12 y 12: grupos de 4, un cuadrado;
//   a 9 y 9:   grupos de 3, un triángulo.

type Trazo = [number, number, number, number];

const CUADRADO: Trazo[] = [
  [2, 2, 2, 14], // izquierda
  [2, 2, 14, 2], // arriba
  [14, 2, 14, 14], // derecha
  [2, 14, 14, 14], // abajo
  [2, 14, 14, 2], // diagonal
];

const TRIANGULO: Trazo[] = [
  [2, 14, 8, 2],
  [8, 2, 14, 14],
  [2, 14, 14, 14],
];

function trazosDelGrupo(tamGrupo: number): Trazo[] {
  if (tamGrupo === 3) return TRIANGULO;
  return CUADRADO.slice(0, tamGrupo);
}

function Grupo({ palitos, tamGrupo }: { palitos: number; tamGrupo: number }) {
  const trazos = trazosDelGrupo(tamGrupo);
  return (
    <svg viewBox="0 0 16 16" className="palitos-grupo" aria-hidden>
      {trazos.map(([x1, y1, x2, y2], i) => (
        <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} className={i < palitos ? 'palito' : 'palito-vacio'} />
      ))}
    </svg>
  );
}

export function Palitos({ puntos, total }: { puntos: number; total: number }) {
  const tamGrupo = total / 6;
  const grupos = Array.from({ length: 6 }, (_, k) => Math.max(0, Math.min(tamGrupo, puntos - k * tamGrupo)));
  return (
    <span className="palitos" role="img" aria-label={`${puntos} ${puntos === 1 ? 'punto' : 'puntos'}`}>
      <span className="palitos-fila" title="malas">
        {grupos.slice(0, 3).map((p, k) => (
          <Grupo key={k} palitos={p} tamGrupo={tamGrupo} />
        ))}
      </span>
      <span className="palitos-fila palitos-buenas" title="buenas">
        {grupos.slice(3).map((p, k) => (
          <Grupo key={k} palitos={p} tamGrupo={tamGrupo} />
        ))}
      </span>
    </span>
  );
}
