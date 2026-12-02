// Los puntos con palitos, como se anotan en el papel. Siempre 3 grupos para las
// malas y 3 para las buenas:
//   a 15 y 15: grupos de 5, un cuadrado con la diagonal;
//   a 12 y 12: grupos de 4, un cuadrado;
//   a 9 y 9:   grupos de 3, un triángulo.

type Segment = [number, number, number, number];

const SQUARE: Segment[] = [
  [2, 2, 2, 14], // izquierda
  [2, 2, 14, 2], // arriba
  [14, 2, 14, 14], // derecha
  [2, 14, 14, 14], // abajo
  [2, 14, 14, 2], // diagonal
];

const TRIANGLE: Segment[] = [
  [2, 14, 8, 2],
  [8, 2, 14, 14],
  [2, 14, 14, 14],
];

function groupSegments(groupSize: number): Segment[] {
  if (groupSize === 3) return TRIANGLE;
  return SQUARE.slice(0, groupSize);
}

function Group({ marks: marks, groupSize: groupSize }: { marks: number; groupSize: number }) {
  const segments = groupSegments(groupSize);
  return (
    <svg viewBox="0 0 16 16" className="marks-group" aria-hidden>
      {segments.map(([x1, y1, x2, y2], i) => (
        <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} className={i < marks ? 'mark' : 'mark-empty'} />
      ))}
    </svg>
  );
}

export function TallyMarks({ points: points, total }: { points: number; total: number }) {
  const groupSize = total / 6;
  const groups = Array.from({ length: 6 }, (_, k) => Math.max(0, Math.min(groupSize, points - k * groupSize)));
  return (
    <span className="marks" role="img" aria-label={`${points} ${points === 1 ? 'punto' : 'puntos'}`}>
      <span className="marks-row" title="malas">
        {groups.slice(0, 3).map((p, k) => (
          <Group key={k} marks={p} groupSize={groupSize} />
        ))}
      </span>
      <span className="marks-row marks-buenas" title="buenas">
        {groups.slice(3).map((p, k) => (
          <Group key={k} marks={p} groupSize={groupSize} />
        ))}
      </span>
    </span>
  );
}
