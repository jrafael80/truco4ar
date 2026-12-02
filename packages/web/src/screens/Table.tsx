import type { Room } from '@colyseus/sdk';
import { useState } from 'react';
import type { ClientAction, ScoreEntry, Trick, Team, TableInfo, View } from '@truco/engine';
import { ScoreSheet } from '../components/ScoreSheet.tsx';
import { Card } from '../components/Card.tsx';
import { RoundTable } from '../components/RoundTable.tsx';
import { TallyMarks } from '../components/TallyMarks.tsx';
import { TRUCO_SHOUT, ENVIDO_NAME, FLOR_NAME, TRUCO_NAME, florText, scoreLabel, gameLengthText, scoreEntryText, envidoText, eventText, handEndText } from '../texts.ts';

export function Table({ info, room }: { info: TableInfo; room: Room }) {
  const v = info.view!;
  // En el pica-pica la vista es la de mi duelo: yo es mi lugar en el duelo.
  const me = v.me;
  const seatOf = (i: number) => (v.pica ? v.pica.seats[i]! : i);
  const myTeam: Team = me === null ? 0 : ((me % 2) as Team);
  const sendAction = (a: ClientAction) => room.send('action', a);
  const a = v.actions;
  const m = v.hand;

  // Con una pantalla compartida conectada, el celular muestra solo la mano (salvo que se pida ver la mesa).
  const [showTable, setShowTable] = useState(false);
  const handOnly = info.hasScreen && !showTable;
  // Modo puntos declarados
  const [confirming, setConfirming] = useState<'close' | 'fold' | null>(null);
  const [correcting, setCorrecting] = useState(false);
  const byVoice = v.config.callMode === 'voice';
  const watching = me === null;
  const teamName = (eq: Team) => (watching ? `pareja ${eq + 1}` : eq === myTeam ? 'nosotros' : 'ellos');
  const recordScore = (scoreEntry: ScoreEntry) => {
    sendAction({ kind: 'recordScore', scoreEntry: scoreEntry });
    setCorrecting(false);
  };

  const stamp = currentStamp(v);
  const events = m.events
    .map((e) => eventText(e, v))
    .filter((t): t is string => t !== null)
    .slice(-3);

  return (
    <main className="table">
      <header className="scoreboard" aria-label="Puntaje">
        <div className="team-score">
          <span>{watching ? 'Pareja 1' : 'Nosotros'}</span>
          <strong>{v.points[myTeam]}</strong>
          <TallyMarks points={v.points[myTeam]} total={v.config.pointsToWin} />
          <small className="score-label">{scoreLabel(v.points[myTeam], v.config.pointsToWin)}</small>
        </div>
        <div className="game-length">{gameLengthText(v.config.pointsToWin)}</div>
        <div className="team-score">
          <span>{watching ? 'Pareja 2' : 'Ellos'}</span>
          <strong>{v.points[(1 - myTeam) as Team]}</strong>
          <TallyMarks points={v.points[(1 - myTeam) as Team]} total={v.config.pointsToWin} />
          <small className="score-label">{scoreLabel(v.points[(1 - myTeam) as Team], v.config.pointsToWin)}</small>
        </div>
      </header>

      {watching && <p className="note watching-notice">Estás mirando la partida.</p>}
      {v.pica && <PicaNotice v={v} />}
      <RoundTable
        seats={v.players.map((j, i) => ({
          name: j.name,
          team: j.team,
          connected: info.seats[seatOf(i)]?.connected,
          cards: i === me ? undefined : j.cardsInHand,
        }))}
        bottom={me ?? 0}
        me={me}
        turn={m.end || m.toScore ? null : m.turn}
        lead={m.lead}
        dealer={m.dealer}
      />

      <section className={`felt ${handOnly ? 'felt-compact' : ''}`} aria-label="Mesa">
        {!handOnly && (
        <div className={`tricks ${v.players.length > 2 ? 'tricks-many' : ''}`}>
          {[0, 1, 2].map((i) => (
            <TrickColumn key={i} number={i + 1} trick={m.tricks[i]} v={v} myTeam={myTeam} />
          ))}
        </div>
        )}
        {handOnly && !stamp && <p className="note felt-notice">La mesa está en la pantalla compartida.</p>}
        {stamp && (
          <div className={`stamp stamp-${stamp.kind}`} role="status" key={stamp.key}>
            <span className="stamp-who">{stamp.who}</span>
            <span className="stamp-text">{stamp.text}</span>
          </div>
        )}
      </section>

      {info.hasScreen && (
        <button className="button-link button-show-table" onClick={() => setShowTable(!showTable)}>
          {showTable ? 'Mostrar solo mi mano' : 'Ver la mesa acá también'}
        </button>
      )}

      <p className="status" role="status">
        {statusText(v, me)}
      </p>
      {events.length > 0 && (
        <ul className="events" aria-label="Últimas jugadas">
          {events.map((t, i) => (
            <li key={`${m.number}-${m.events.length}-${i}`}>{t}</li>
          ))}
        </ul>
      )}

      <section className="my-hand" aria-label="Tus cartas">
        {v.myCards.map((c) => (
          <Card
            key={`${c.number}-${c.suit}`}
            card={c}
            onClick={() => sendAction({ kind: 'playCard', card: c })}
            disabled={!a.playCard}
          />
        ))}
      </section>

      <nav className="actions" aria-label="Acciones">
        {a.flor.map((call) => (
          <button key={call} className="button button-call" onClick={() => sendAction({ kind: 'callFlor', call: call })}>
            {FLOR_NAME[call]}
          </button>
        ))}
        {a.respond && (
          <>
            {a.accept && (
              <button className="button button-primary" onClick={() => sendAction({ kind: 'respond', accept: true })}>
                Quiero
              </button>
            )}
            <button className="button" onClick={() => sendAction({ kind: 'respond', accept: false })}>
              {m.flor.pending ? 'Con flor me achico' : 'No quiero'}
            </button>
          </>
        )}
        {a.truco && (
          <button className="button button-call" onClick={() => sendAction({ kind: 'callTruco' })}>
            {TRUCO_NAME[a.truco]}
          </button>
        )}
        {a.envido.map((call) => (
          <button key={call} className="button button-envido" onClick={() => sendAction({ kind: 'callEnvido', call: call })}>
            {ENVIDO_NAME[call]}
          </button>
        ))}
        {byVoice && confirming && (
          <>
            <button
              className="button button-primary"
              onClick={() => {
                sendAction({ kind: confirming === 'fold' ? 'fold' : 'closeHand' });
                setConfirming(null);
              }}
            >
              {confirming === 'fold' ? 'Sí, me voy al mazo' : 'Sí, terminó'}
            </button>
            <button className="button" onClick={() => setConfirming(null)}>
              Seguir jugando
            </button>
          </>
        )}
        {byVoice && !confirming && a.fold && (
          <button className="button" onClick={() => setConfirming('fold')}>
            Me voy al mazo
          </button>
        )}
        {byVoice && !confirming && a.closeHand && (
          <button className="button" onClick={() => setConfirming('close')}>
            No quiero / terminó la mano
          </button>
        )}
        {!byVoice && a.fold && (
          <button className="button button-subtle" onClick={() => sendAction({ kind: 'fold' })}>
            Me voy al mazo
          </button>
        )}
      </nav>

      {a.recordScore && (!m.end || correcting) && (
        <div className="end-dialog">
          <ScoreSheet v={v} myTeam={myTeam} recordScore={recordScore} cancel={m.end ? () => setCorrecting(false) : undefined} />
        </div>
      )}
      {v.hand.toScore && !m.end && !a.recordScore && <p className="status">Anotando los puntos…</p>}

      {m.end && v.winner === null && !correcting && (
        <div className="end-dialog" role="dialog" aria-label="Fin de la mano">
          <div className="panel">
            <p className="dialog-title">
              {m.end.reason === 'scored' ? scoreEntryText(v, teamName) : handEndText(v, myTeam)}
            </p>
            {envidoText(v, myTeam) && <p>{envidoText(v, myTeam)}</p>}
            {florText(v, myTeam) && <p>{florText(v, myTeam)}</p>}
            {v.pica && !v.pica.finished && <p className="note">Esperando que terminen los otros duelos.</p>}
            {v.pica?.finished && (
              <p>
                Pica-pica: nosotros {v.pica.handPoints[myTeam]}, ellos {v.pica.handPoints[(1 - myTeam) as Team]}
              </p>
            )}
            {a.recordScore && (
              <button className="button-link" onClick={() => setCorrecting(true)}>
                Corregir lo anotado
              </button>
            )}
            {a.nextHand && (
              <button className="button button-primary" onClick={() => sendAction({ kind: 'nextHand' })}>
                Siguiente mano
              </button>
            )}
          </div>
        </div>
      )}

      {v.winner !== null && !correcting && (
        <div className="end-dialog" role="dialog" aria-label="Fin de la partida">
          <div className="panel">
            <p className="poster-title winner-title">{v.winner === myTeam ? '¡Ganamos!' : 'Ganaron ellos'}</p>
            <p>
              {v.points[myTeam]} a {v.points[(1 - myTeam) as Team]}
            </p>
            {envidoText(v, myTeam) && <p>{envidoText(v, myTeam)}</p>}
            {florText(v, myTeam) && <p>{florText(v, myTeam)}</p>}
            {byVoice && scoreEntryText(v, teamName) && <p>{scoreEntryText(v, teamName)}</p>}
            {a.recordScore && (
              <button className="button-link" onClick={() => setCorrecting(true)}>
                Corregir lo anotado
              </button>
            )}
            {info.isHost ? (
              <>
                <button className="button button-primary" onClick={() => room.send('start')}>
                  Jugar otra
                </button>
                <button className="button" onClick={() => room.send('backToLobby')}>
                  Volver a la sala (cambiar lugares)
                </button>
              </>
            ) : (
              <p className="note">Quien creó la mesa puede empezar otra.</p>
            )}
          </div>
        </div>
      )}
    </main>
  );
}

export function TrickColumn({ number: number, trick: trick, v, myTeam: myTeam }: { number: number; trick?: Trick; v: View; myTeam: Team }) {
  const result =
    trick?.result == null
      ? ''
      : trick.result === 'parda'
        ? 'Parda'
        : trick.result === myTeam
          ? 'Nuestra'
          : 'De ellos';
  return (
    <div className="trick">
      <span className="trick-number">{number}ª</span>
      <div className="trick-cards">
        {trick?.plays.map((j) => (
          <figure key={j.player} className="play">
            <Card card={j.card} small />
            <figcaption>{v.players[j.player]?.name}</figcaption>
          </figure>
        ))}
      </div>
      {result && <span className={`trick-result ${result === 'Nuestra' ? 'trick-ours' : ''}`}>{result}</span>}
    </div>
  );
}

export function currentStamp(v: View): { kind: string; text: string; who: string; key: string } | null {
  const m = v.hand;
  const name = (j: number) => v.players[j]?.name ?? '';
  if (m.flor.pending) {
    const last = m.flor.chain[m.flor.chain.length - 1]!;
    return {
      kind: 'envido',
      text: `¡${FLOR_NAME[last]}!`,
      who: name(m.flor.pending.player),
      key: `f${m.flor.chain.length}`,
    };
  }
  if (m.envido.pending) {
    const last = m.envido.chain[m.envido.chain.length - 1]!;
    return {
      kind: 'envido',
      text: `¡${ENVIDO_NAME[last]}!`,
      who: name(m.envido.pending.player),
      key: `e${m.envido.chain.length}`,
    };
  }
  if (m.truco.pending) {
    return {
      kind: 'truco',
      text: TRUCO_SHOUT[m.truco.pending.level],
      who: name(m.truco.pending.player),
      key: `t${m.truco.pending.level}`,
    };
  }
  return null;
}

function statusText(v: View, me: number | null): string {
  const m = v.hand;
  if (v.winner !== null || m.end) return '';
  if (m.truco.pending || m.envido.pending || m.flor.pending) {
    return v.actions.respond ? 'Te cantaron: ¿querés?' : 'Esperando la respuesta';
  }
  if (m.turn === me) return 'Te toca';
  return `Juega ${v.players[m.turn]?.name}`;
}

/** Mano de pica-pica: contra quién juego y cómo van los otros duelos. */
function PicaNotice({ v }: { v: View }) {
  const pica = v.pica!;
  const rival = v.players[1 - (v.me ?? 0)]?.name;
  return (
    <section className="pica-notice" aria-label="Pica-pica">
      <p className="pica-notice-title">
        Pica-pica{v.me !== null ? `: vos contra ${rival}` : ''}
      </p>
      <ul className="pica-notice-duels">
        {pica.duels.map((d) => {
          const dv = d.view;
          const names = dv.players.map((j) => j.name).join(' – ');
          const status = dv.hand.end ? 'terminó' : dv.hand.toScore ? 'anotando' : `${dv.hand.tricks.length}ª baza`;
          return (
            <li key={d.seats.join('-')} className={d.seats.join() === pica.seats.join() ? 'pica-notice-mine' : ''}>
              {names} <small>{status}</small>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
