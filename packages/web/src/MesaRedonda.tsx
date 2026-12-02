// La mesa vista desde arriba: cada jugador en su silla, en el orden real de juego.
// Se juega en sentido antihorario: el que sigue es el de la derecha. Vos (o el
// asiento 0 en la tele) abajo; el siguiente a tu derecha, y así alrededor.

export interface Silla {
  nombre: string | null;
  /** null: todavía no se sabe (silla libre en la espera). */
  equipo: 0 | 1 | null;
  conectado?: boolean;
  cartas?: number;
}

export function MesaRedonda({
  sillas,
  abajo,
  yo = null,
  turno = null,
  lead: lead = null,
  reparte = null,
  enfrente = false,
  tam = 'chica',
  alElegir,
}: {
  sillas: Silla[];
  /** Asiento que se dibuja abajo. */
  abajo: number;
  yo?: number | null;
  turno?: number | null;
  lead?: number | null;
  reparte?: number | null;
  /** Marcar con una línea a quién tiene enfrente cada uno (pica-pica). */
  enfrente?: boolean;
  tam?: 'chica' | 'grande';
  /** Si se pasa, las sillas libres se pueden tocar para sentarse ahí. */
  alElegir?: (asiento: number) => void;
}) {
  const n = sillas.length;
  const pos = (i: number) => {
    const r = (i - abajo + n) % n;
    // Abajo es 270°; antihorario visto desde arriba = el siguiente a la derecha.
    const ang = ((270 + (r * 360) / n) * Math.PI) / 180;
    return { x: 50 + 40 * Math.cos(ang), y: 50 - 38 * Math.sin(ang) };
  };

  return (
    <div className={`mesa-redonda mesa-redonda-${tam}`} role="list" aria-label="Orden de la mesa">
      <div className="mesa-redonda-pano" aria-hidden>
        {enfrente && n >= 4 && (
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="mesa-redonda-lineas">
            {Array.from({ length: n / 2 }, (_, i) => {
              const a = pos(i);
              const b = pos(i + n / 2);
              return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} />;
            })}
          </svg>
        )}
        <span className="mesa-redonda-sentido">↺</span>
      </div>
      {sillas.map((s, i) => {
        const { x, y } = pos(i);
        const libre = s.nombre === null;
        const clases = [
          'silla',
          libre ? 'silla-libre' : '',
          turno === i ? 'silla-turno' : '',
          yo === i ? 'silla-yo' : '',
        ].join(' ');
        const etiquetas = [lead === i ? 'mano' : null, reparte === i ? 'reparte' : null].filter(Boolean);
        const contenido = (
          <>
            <span className="silla-nombre">
              {s.equipo !== null && <span className={`marca-equipo equipo-${s.equipo}`} aria-hidden />}
              {libre ? 'Libre' : s.nombre}
              {yo === i && ' (vos)'}
            </span>
            {(etiquetas.length > 0 || s.conectado === false) && (
              <span className="silla-etiquetas">
                {etiquetas.join(' · ')}
                {s.conectado === false && (etiquetas.length ? ' · ' : '') + 'sin conexión'}
              </span>
            )}
            {s.cartas !== undefined && s.cartas > 0 && (
              <span className="silla-cartas" aria-label={`${s.cartas} cartas`}>
                {'▮'.repeat(s.cartas)}
              </span>
            )}
          </>
        );
        const estilo = { left: `${x}%`, top: `${y}%` };
        return libre && alElegir ? (
          <button
            key={i}
            className={`${clases} silla-elegible`}
            style={estilo}
            onClick={() => alElegir(i)}
            aria-label={`Sentarme en el lugar ${i + 1}`}
          >
            {contenido}
            <span className="silla-etiquetas">sentarme acá</span>
          </button>
        ) : (
          <div key={i} role="listitem" className={clases} style={estilo}>
            {contenido}
          </div>
        );
      })}
    </div>
  );
}
