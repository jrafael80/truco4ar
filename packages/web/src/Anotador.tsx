// Puntos declarados: al terminar la mano, alguien anota lo que se cantó, como en el papel.

import type { Anotacion, Equipo, Vista } from '@truco/engine';
import { useState } from 'react';

const TEXTO_TRUCO: Record<number, string> = { 0: '0', 1: '1', 2: '2 · truco', 3: '3 · retruco', 4: '4 · vale cuatro' };

type Juego = 'truco' | 'envido' | 'flor';
const NOMBRE_JUEGO: Record<Juego, string> = { truco: 'Mano (truco)', envido: 'Envido', flor: 'Flor' };

/** Quién gana el envido según los tantos: el más alto, y en empate el más mano. */
export function ganadorEnvido(v: Vista): { equipo: Equipo; jugador: number } | null {
  const t = v.mano.tantos;
  if (!t) return null;
  const n = v.jugadores.length;
  const orden = Array.from({ length: n }, (_, i) => (v.mano.mano + i) % n);
  const mejor = Math.max(...t);
  const jugador = orden.find((j) => t[j] === mejor)!;
  return { equipo: v.jugadores[jugador]!.equipo, jugador };
}

export function Anotador({
  v,
  miEquipo,
  anotar,
  cancelar,
}: {
  v: Vista;
  miEquipo: Equipo;
  anotar: (a: Anotacion) => void;
  cancelar?: () => void;
}) {
  const previa = v.mano.anotacion;
  const sugerido = ganadorEnvido(v);
  const meta = v.config.puntosParaGanar;
  const juegos: Juego[] = v.config.flor ? ['truco', 'envido', 'flor'] : ['truco', 'envido'];
  const ganadorSugerido = v.mano.aAnotar?.ganadorSugerido ?? null;

  const inicial = (): Anotacion => {
    if (previa) return structuredClone(previa);
    const truco: [number, number] = [0, 0];
    if (ganadorSugerido !== null) truco[ganadorSugerido] = 1;
    return { truco, envido: [0, 0], flor: [0, 0] };
  };
  const [nota, setNota] = useState<Anotacion>(inicial);

  // Los dos equipos, el mío a la izquierda.
  const columnas = [miEquipo, (1 - miEquipo) as Equipo] as const;
  const nombre = (eq: Equipo) => (eq === miEquipo ? 'Nosotros' : 'Ellos');

  function poner(juego: Juego, eq: Equipo, valor: number) {
    const fila: [number, number] = [...nota[juego]];
    fila[eq] = valor;
    // Cada juego lo gana un solo equipo: al darle puntos a uno, el otro queda en 0.
    if (valor > 0) fila[(1 - eq) as Equipo] = 0;
    setNota({ ...nota, [juego]: fila });
  }

  const listo = (nota.truco[0] > 0) !== (nota.truco[1] > 0);
  const total = (eq: Equipo) => juegos.reduce((s, j) => s + nota[j][eq], 0);

  return (
    <div className="panel anotador" role="dialog" aria-label="Anotar los puntos de la mano">
      <p className="cartel-titulo">Anotar la mano</p>
      {v.mano.tantos && <TantosDeTodos v={v} resaltar={sugerido?.jugador ?? null} />}

      <table className="planilla">
        <thead>
          <tr>
            <th scope="col" />
            {columnas.map((eq) => (
              <th key={eq} scope="col">
                <span className={`marca-equipo equipo-${eq}`} aria-hidden /> {nombre(eq)}
                {ganadorSugerido === eq && <small className="planilla-sugerencia">ganó la mano ({motivoSugerencia(v)})</small>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {juegos.map((juego) => (
            <tr key={juego}>
              <th scope="row">{NOMBRE_JUEGO[juego]}</th>
              {columnas.map((eq) => (
                <td key={eq}>
                  <select
                    aria-label={`${NOMBRE_JUEGO[juego]} de ${nombre(eq)}`}
                    value={nota[juego][eq]}
                    onChange={(e) => poner(juego, eq, Number(e.target.value))}
                  >
                    {Array.from({ length: (juego === 'truco' ? 4 : meta) + 1 }, (_, n) => (
                      <option key={n} value={n}>
                        {juego === 'truco' ? TEXTO_TRUCO[n] : n}
                      </option>
                    ))}
                  </select>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">Total</th>
            {columnas.map((eq) => (
              <td key={eq} className="planilla-total">
                {total(eq)}
              </td>
            ))}
          </tr>
        </tfoot>
      </table>
      {!listo && <p className="nota">La mano la gana un solo equipo: poné sus puntos (1 a 4).</p>}

      <button className="boton boton-principal" disabled={!listo} onClick={() => anotar(nota)}>
        {previa ? 'Guardar corrección' : 'Anotar'}
      </button>
      {cancelar && (
        <button className="boton-texto" onClick={cancelar}>
          Dejar como estaba
        </button>
      )}
    </div>
  );
}

function motivoSugerencia(v: Vista): string {
  const a = v.mano.aAnotar;
  if (a?.motivo === 'mazo' && a.jugador !== null) return `${v.jugadores[a.jugador]?.nombre} se fue al mazo`;
  return 'por las bazas';
}

/** Los puntos (tanto) de cada jugador, a la vista de todos al cerrar la mano. */
export function TantosDeTodos({ v, resaltar }: { v: Vista; resaltar: number | null }) {
  const t = v.mano.tantos;
  if (!t) return null;
  return (
    <p className="nota anotador-tantos">
      Puntos de cada uno:{' '}
      {t.map((x, j) => (
        <span key={j} className={resaltar === j ? 'tanto-ganador' : ''}>
          {v.jugadores[j]?.nombre} {x}
          {j < t.length - 1 ? ', ' : ''}
        </span>
      ))}
    </p>
  );
}
