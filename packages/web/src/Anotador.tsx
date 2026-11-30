// Puntos declarados: al terminar la mano, alguien anota lo que se cantó, como en el papel.

import type { Anotacion, Equipo, Vista } from '@truco/engine';
import { useState } from 'react';

const VALOR_MANO = [
  { puntos: 1, texto: 'Sin truco', detalle: '1' },
  { puntos: 2, texto: 'Truco', detalle: '2' },
  { puntos: 3, texto: 'Retruco', detalle: '3' },
  { puntos: 4, texto: 'Vale cuatro', detalle: '4' },
] as const;

const VALOR_ENVIDO = [1, 2, 3, 4, 5, 7] as const;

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
  const florEnMesa = v.config.flor === true;
  const valores: number[] = florEnMesa ? [...new Set([...VALOR_ENVIDO, 3, 4, 6])].sort((a, b) => a - b) : [...VALOR_ENVIDO];
  const falta = v.config.puntosParaGanar - Math.max(v.puntos[0], v.puntos[1]);

  const [ganador, setGanador] = useState<Equipo | null>(previa?.mano.ganador ?? v.mano.aAnotar?.ganadorSugerido ?? null);
  const [puntos, setPuntos] = useState<1 | 2 | 3 | 4>(previa?.mano.puntos ?? 1);
  const [huboEnvido, setHuboEnvido] = useState(previa ? previa.envido !== null : false);
  const [ganadorEnv, setGanadorEnv] = useState<Equipo | null>(previa?.envido?.ganador ?? sugerido?.equipo ?? null);
  const [puntosEnv, setPuntosEnv] = useState<number>(previa?.envido?.puntos ?? 2);

  const nombre = (eq: Equipo) => (eq === miEquipo ? 'Nosotros' : 'Ellos');
  const listo = ganador !== null && (!huboEnvido || ganadorEnv !== null);

  function confirmar() {
    if (!listo) return;
    anotar({
      mano: { ganador: ganador!, puntos },
      envido: huboEnvido ? { ganador: ganadorEnv!, puntos: puntosEnv } : null,
    });
  }

  return (
    <div className="panel anotador" role="dialog" aria-label="Anotar los puntos de la mano">
      <p className="cartel-titulo">Anotar la mano</p>
      {v.mano.tantos && <TantosDeTodos v={v} resaltar={sugerido?.jugador ?? null} />}

      <fieldset className="opciones">
        <legend>¿Quién se llevó la mano?</legend>
        {([miEquipo, (1 - miEquipo) as Equipo] as const).map((eq) => (
          <button key={eq} type="button" className="opcion" aria-pressed={ganador === eq} onClick={() => setGanador(eq)}>
            {nombre(eq)}
            {v.mano.aAnotar?.ganadorSugerido === eq && <small> ({motivoSugerencia(v)})</small>}
          </button>
        ))}
      </fieldset>

      <fieldset className="opciones opciones-4">
        <legend>¿Cuánto valía?</legend>
        {VALOR_MANO.map((o) => (
          <button key={o.puntos} type="button" className="opcion" aria-pressed={puntos === o.puntos} onClick={() => setPuntos(o.puntos)}>
            {o.texto}
            <small> {o.detalle}</small>
          </button>
        ))}
      </fieldset>

      <fieldset className="opciones">
        <legend>{florEnMesa ? '¿Se jugó envido o flor?' : '¿Se jugó el envido?'}</legend>
        <button type="button" className="opcion" aria-pressed={!huboEnvido} onClick={() => setHuboEnvido(false)}>
          No
        </button>
        <button type="button" className="opcion" aria-pressed={huboEnvido} onClick={() => setHuboEnvido(true)}>
          Sí
        </button>
      </fieldset>

      {huboEnvido && (
        <>
          <fieldset className="opciones">
            <legend>{florEnMesa ? '¿Quién lo ganó?' : '¿Quién ganó el envido?'}</legend>
            {([miEquipo, (1 - miEquipo) as Equipo] as const).map((eq) => (
              <button key={eq} type="button" className="opcion" aria-pressed={ganadorEnv === eq} onClick={() => setGanadorEnv(eq)}>
                {nombre(eq)}
              </button>
            ))}
          </fieldset>
          <fieldset className="opciones opciones-4">
            <legend>¿Cuántos puntos?</legend>
            {valores.map((n) => (
              <button key={n} type="button" className="opcion" aria-pressed={puntosEnv === n} onClick={() => setPuntosEnv(n)}>
                {n}
              </button>
            ))}
            <button type="button" className="opcion" aria-pressed={puntosEnv === falta && !valores.includes(falta)} onClick={() => setPuntosEnv(falta)}>
              Falta <small>{falta}</small>
            </button>
          </fieldset>
        </>
      )}

      <button className="boton boton-principal" disabled={!listo} onClick={confirmar}>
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
