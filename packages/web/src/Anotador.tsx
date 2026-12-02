// Puntos declarados: al terminar la mano, alguien anota lo que se cantó, como en el papel.

import type { ScoreEntry, Team, View } from '@truco/engine';
import { useState } from 'react';

const TRUCO_LABEL: Record<number, string> = { 0: '0', 1: '1', 2: '2 · truco', 3: '3 · retruco', 4: '4 · vale cuatro' };

type ScoreRow = 'truco' | 'envido' | 'flor';
const SCORE_ROW_NAME: Record<ScoreRow, string> = { truco: 'Mano (truco)', envido: 'Envido', flor: 'Flor' };

/** Quién gana el envido según los tantos: el más alto, y en empate el más mano. */
export function envidoWinner(v: View): { team: Team; player: number } | null {
  const t = v.hand.tantos;
  if (!t) return null;
  const n = v.players.length;
  const order = Array.from({ length: n }, (_, i) => (v.hand.lead + i) % n);
  const best = Math.max(...t);
  const player = order.find((j) => t[j] === best)!;
  return { team: v.players[player]!.team, player: player };
}

export function ScoreSheet({
  v,
  myTeam: myTeam,
  recordScore: recordScore,
  cancel: cancel,
}: {
  v: View;
  myTeam: Team;
  recordScore: (a: ScoreEntry) => void;
  cancel?: () => void;
}) {
  const previous = v.hand.scoreEntry;
  const suggested = envidoWinner(v);
  const target = v.config.pointsToWin;
  const rows: ScoreRow[] = v.config.flor ? ['truco', 'envido', 'flor'] : ['truco', 'envido'];
  const suggestedWinner = v.hand.toScore?.suggestedWinner ?? null;

  const initial = (): ScoreEntry => {
    if (previous) return structuredClone(previous);
    const truco: [number, number] = [0, 0];
    if (suggestedWinner !== null) truco[suggestedWinner] = 1;
    return { truco, envido: [0, 0], flor: [0, 0] };
  };
  const [entry, setEntry] = useState<ScoreEntry>(initial);

  // Los dos equipos, el mío a la izquierda.
  const columns = [myTeam, (1 - myTeam) as Team] as const;
  const name = (eq: Team) => (eq === myTeam ? 'Nosotros' : 'Ellos');

  function set(row: ScoreRow, eq: Team, value: number) {
    const pair: [number, number] = [...entry[row]];
    pair[eq] = value;
    // Cada juego lo gana un solo equipo: al darle puntos a uno, el otro queda en 0.
    if (value > 0) pair[(1 - eq) as Team] = 0;
    setEntry({ ...entry, [row]: pair });
  }

  const ready = (entry.truco[0] > 0) !== (entry.truco[1] > 0);
  const total = (eq: Team) => rows.reduce((s, j) => s + entry[j][eq], 0);

  return (
    <div className="panel score-sheet" role="dialog" aria-label="Anotar los puntos de la mano">
      <p className="dialog-title">Anotar la mano</p>
      {v.hand.tantos && <EveryonesTanto v={v} highlight={suggested?.player ?? null} />}

      <table className="score-table">
        <thead>
          <tr>
            <th scope="col" />
            {columns.map((eq) => (
              <th key={eq} scope="col">
                <span className={`team-dot team-${eq}`} aria-hidden /> {name(eq)}
                {suggestedWinner === eq && <small className="score-table-hint">ganó la mano ({suggestionReason(v)})</small>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row}>
              <th scope="row">{SCORE_ROW_NAME[row]}</th>
              {columns.map((eq) => (
                <td key={eq}>
                  <select
                    aria-label={`${SCORE_ROW_NAME[row]} de ${name(eq)}`}
                    value={entry[row][eq]}
                    onChange={(e) => set(row, eq, Number(e.target.value))}
                  >
                    {Array.from({ length: (row === 'truco' ? 4 : target) + 1 }, (_, n) => (
                      <option key={n} value={n}>
                        {row === 'truco' ? TRUCO_LABEL[n] : n}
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
            {columns.map((eq) => (
              <td key={eq} className="score-table-total">
                {total(eq)}
              </td>
            ))}
          </tr>
        </tfoot>
      </table>
      {!ready && <p className="note">La mano la gana un solo equipo: poné sus puntos (1 a 4).</p>}

      <button className="button button-primary" disabled={!ready} onClick={() => recordScore(entry)}>
        {previous ? 'Guardar corrección' : 'Anotar'}
      </button>
      {cancel && (
        <button className="button-link" onClick={cancel}>
          Dejar como estaba
        </button>
      )}
    </div>
  );
}

function suggestionReason(v: View): string {
  const a = v.hand.toScore;
  if (a?.reason === 'fold' && a.player !== null) return `${v.players[a.player]?.name} se fue al mazo`;
  return 'por las bazas';
}

/** Los puntos (tanto) de cada jugador, a la vista de todos al cerrar la mano. */
export function EveryonesTanto({ v, highlight: highlight }: { v: View; highlight: number | null }) {
  const t = v.hand.tantos;
  if (!t) return null;
  return (
    <p className="note score-sheet-tantos">
      Puntos de cada uno:{' '}
      {t.map((x, j) => (
        <span key={j} className={highlight === j ? 'tanto-winner' : ''}>
          {v.players[j]?.name} {x}
          {j < t.length - 1 ? ', ' : ''}
        </span>
      ))}
    </p>
  );
}
