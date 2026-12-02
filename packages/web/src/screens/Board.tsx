// La mesa en una pantalla compartida (tele, tablet, compu): se ve todo lo público, ninguna mano.

import type { Team, TableInfo, View } from '@truco/engine';
import { QRCodeSVG } from 'qrcode.react';
import { Card } from '../components/Card.tsx';
import { RoundTable } from '../components/RoundTable.tsx';
import { TallyMarks } from '../components/TallyMarks.tsx';
import { predictedTeams } from './Lobby.tsx';
import { EveryonesTanto, envidoWinner } from '../components/ScoreSheet.tsx';
import { currentStamp } from './Table.tsx';
import { scoreLabel, scoreEntryText, eventText, gameLengthText } from '../texts.ts';

function teamNames(v: View | null, info: TableInfo, eq: Team): string {
  const names = v && !v.pica
    ? v.players.filter((j) => j.team === eq).map((j) => j.name)
    : info.seats.filter((a, i) => a && i % 2 === eq).map((a) => a!.name);
  if (names.length === 0) return `Pareja ${eq + 1}`;
  return names.length === 1 ? names[0]! : `${names.slice(0, -1).join(', ')} y ${names.at(-1)}`;
}

export function Board({ info }: { info: TableInfo }) {
  const v = info.view;
  const link = `${location.origin}${location.pathname}?table=${info.code}`;

  if (!v) {
    const seated = info.seats.filter((a) => a !== null).length;
    const teams = predictedTeams(info.seats);
    return (
      <main className="board board-lobby">
        <div className="board-invite">
          <p className="board-label">Para sentarte, escaneá o entrá con el código</p>
          <p className="big-code board-code">{info.code}</p>
          <div className="qr">
            <QRCodeSVG value={link} size={260} bgColor="#FBF8F1" fgColor="#221C18" marginSize={2} />
          </div>
        </div>
        <ol className="seat-list board-seats">
          {info.seats.map((a, i) => (
            <li key={i} className={a ? '' : 'seat-slot-free'}>
              {teams[i] !== null && <span className={`team-dot team-${teams[i]}`} aria-hidden />}
              <span className="seat-slot-name">{a ? a.name : 'Libre'}</span>
            </li>
          ))}
          <li className="board-missing">
            {[2, 4, 6].includes(seated) ? `${seated} sentados: se puede empezar` : `${seated} sentados`}
          </li>
        </ol>
      </main>
    );
  }

  const m = v.hand;
  const stamp = currentStamp(v);
  const events = m.events
    .map((e) => eventText(e, v))
    .filter((t): t is string => t !== null)
    .slice(-4);
  const end = m.end;

  return (
    <main className="board">
      <header className="board-scoreboard">
        {([0, 1] as const).map((eq) => (
          <div key={eq} className="board-team">
            <span className={`team-dot team-${eq}`} aria-hidden />
            <span className="board-team-name">{teamNames(v, info, eq)}</span>
            <strong>{v.points[eq]}</strong>
            <TallyMarks points={v.points[eq]} total={v.config.pointsToWin} />
            <small className="score-label">{scoreLabel(v.points[eq], v.config.pointsToWin)}</small>
          </div>
        ))}
        <span className="game-length">
          Mano {m.number}, a {gameLengthText(v.config.pointsToWin)}
        </span>
      </header>

      {v.pica ? (
        <PicaDuels v={v} info={info} />
      ) : (
      <>
      <RoundTable
        size="large"
        seats={v.players.map((j, i) => ({
          name: j.name,
          team: j.team,
          connected: info.seats[i]?.connected,
          cards: j.cardsInHand,
        }))}
        bottom={0}
        turn={end || m.toScore ? null : m.turn}
        lead={m.lead}
        dealer={m.dealer}
      />

      <section className="felt board-felt" aria-label="Mesa">
        <div className="tricks">
          {[0, 1, 2].map((i) => {
            const b = m.tricks[i];
            const res =
              b?.result == null ? '' : b.result === 'parda' ? 'Parda' : `Para ${teamNames(v, info, b.result)}`;
            return (
              <div className="trick" key={i}>
                <span className="trick-number">{i + 1}ª</span>
                <div className="board-trick-cards">
                  {b?.plays.map((j) => (
                    <figure key={j.player} className="play">
                      <Card card={j.card} />
                      <figcaption>{v.players[j.player]?.name}</figcaption>
                    </figure>
                  ))}
                </div>
                {res && <span className="trick-result">{res}</span>}
              </div>
            );
          })}
        </div>
        {stamp && (
          <div className={`stamp stamp-${stamp.kind} board-stamp`} key={stamp.key}>
            <span className="stamp-who">{stamp.who}</span>
            <span className="stamp-text">{stamp.text}</span>
          </div>
        )}
      </section>

      <footer className="board-footer">
        {m.toScore && !end ? (
          <>
            <p className="board-end">Anotando los puntos…</p>
            <EveryonesTanto v={v} highlight={envidoWinner(v)?.player ?? null} />
          </>
        ) : end?.reason === 'scored' && v.winner === null ? (
          <p className="board-end">{scoreEntryText(v, (eq) => teamNames(v, info, eq))}</p>
        ) : end ? (
          <p className="board-end">
            {v.winner !== null
              ? `¡Ganaron ${teamNames(v, info, v.winner)}!`
              : `Mano para ${teamNames(v, info, end.winner)}${end.points ? `: ${end.points} ${end.points === 1 ? 'punto' : 'puntos'}` : ''}`}
          </p>
        ) : (
          <ul className="events board-events">
            {events.map((t, i) => (
              <li key={`${m.events.length}-${i}`}>{t}</li>
            ))}
          </ul>
        )}
      </footer>
      </>
      )}
    </main>
  );
}

/** Pica-pica en la tele: los tres duelos, cada uno con sus bazas. */
function PicaDuels({ v, info }: { v: View; info: TableInfo }) {
  const pica = v.pica!;
  return (
    <section className="pica-duels" aria-label="Pica-pica">
      <h2 className="pica-duels-title">Pica-pica</h2>
      <div className="pica-duels-grid">
        {pica.duels.map((d) => {
          const dv = d.view;
          const m = dv.hand;
          const turn = m.end || m.toScore ? null : m.turn;
          return (
            <article key={d.seats.join('-')} className="duel">
              <header className="duel-names">
                {dv.players.map((j, i) => (
                  <span key={i} className={turn === i ? 'duel-turn' : ''}>
                    <span className={`team-dot team-${j.team}`} aria-hidden />
                    {j.name}
                    {m.lead === i && <small> (mano)</small>}
                    {info.seats[d.seats[i]!] && !info.seats[d.seats[i]!]!.connected && <small> sin conexión</small>}
                  </span>
                ))}
              </header>
              <div className="duel-tricks">
                {m.tricks.map((b, k) => (
                  <div key={k} className="duel-trick">
                    {b.plays.map((j) => (
                      <Card key={j.player} card={j.card} small />
                    ))}
                  </div>
                ))}
              </div>
              <p className="duel-status">
                {m.end
                  ? m.end.reason === 'scored'
                    ? scoreEntryText(dv, (eq) => dv.players.find((j) => j.team === eq)?.name ?? '')
                    : `Para ${dv.players.find((j) => j.team === m.end!.winner)?.name}: ${m.end.points}`
                  : m.toScore
                    ? 'Anotando…'
                    : ''}
              </p>
            </article>
          );
        })}
      </div>
      {pica.finished && v.winner === null && (
        <p className="board-end">
          Pica-pica: {teamNames(v, info, 0)} {pica.handPoints[0]}, {teamNames(v, info, 1)} {pica.handPoints[1]}
        </p>
      )}
      {v.winner !== null && <p className="board-end">¡Ganaron {teamNames(v, info, v.winner)}!</p>}
    </section>
  );
}
