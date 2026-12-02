import type { Room } from '@colyseus/sdk';
import type { TableInfo, TableOptions } from '@truco/engine';
import { QRCodeSVG } from 'qrcode.react';
import { useState } from 'react';
import { Settings } from '../components/Settings.tsx';
import { RoundTable } from '../components/RoundTable.tsx';
import { gameLengthText } from '../texts.ts';

/** Equipo que le tocaría a cada silla si se empieza ahora: alternado entre los sentados, en orden. */
export function predictedTeams(seats: TableInfo['seats']): (0 | 1 | null)[] {
  let k = 0;
  return seats.map((a) => (a ? ((k++ % 2) as 0 | 1) : null));
}

export function Lobby({ info, room, leave: leave }: { info: TableInfo; room: Room; leave: () => void }) {
  const link = `${location.origin}${location.pathname}?table=${info.code}`;
  const seated = info.seats.filter((a) => a !== null).length;
  const canStart = [2, 4, 6].includes(seated);
  const teams = predictedTeams(info.seats);
  const screenLink = `${link}&screen=1`;
  const [copied, setCopied] = useState(false);
  const [screenLinkCopied, setScreenLinkCopied] = useState(false);

  async function copyScreenLink() {
    try {
      await navigator.clipboard.writeText(screenLink);
      setScreenLinkCopied(true);
    } catch {
      // Sin portapapeles: queda el link para tocar o copiar a mano.
    }
  }

  async function shareLink() {
    const data = { title: 'Truco', text: `Sumate a la mesa ${info.code}`, url: link };
    try {
      if (navigator.share) return await navigator.share(data);
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      // Compartir cancelado: no pasa nada.
    }
  }

  return (
    <main className="lobby">
      <section className="panel lobby-code">
        <p>Mesa</p>
        <p className="big-code" aria-label={`Código ${info.code.split('').join(' ')}`}>
          {info.code}
        </p>
        <div className="qr">
          <QRCodeSVG value={link} size={176} bgColor="#FBF8F1" fgColor="#221C18" marginSize={2} />
        </div>
        <button className="button" onClick={shareLink}>
          {copied ? 'Link copiado' : 'Compartir link'}
        </button>
      </section>

      <section className="panel">
        <h2 className="subtitle">
          {seated} {seated === 1 ? 'sentado' : 'sentados'}, a {gameLengthText(info.config.pointsToWin)}
        </h2>
        <div className="seat-list">
          <RoundTable
            seats={info.seats.map((a, i) => ({
              name: a?.name ?? null,
              team: teams[i] ?? null,
              connected: a?.connected,
            }))}
            bottom={info.me ?? 0}
            me={info.me}
            onPick={(i) => room.send('sit', i)}
          />
          <p className="note">
            Se juega con los sentados (2, 4 o 6), hacia la derecha; los equipos quedan alternados. Tocá una silla libre para
            sentarte o cambiarte.
          </p>
          {info.me !== null && (
            <button className="button-link" onClick={() => room.send('standUp')}>
              Pararme y mirar
            </button>
          )}
        </div>

        {info.audience.length > 0 && (
          <p className="audience">
            <strong>Mirando:</strong> {info.audience.map((a) => a.name).join(', ')}
          </p>
        )}

        {info.isHost ? (
          <button className="button button-primary" disabled={!canStart} onClick={() => room.send('start')}>
            {canStart ? `Empezar con ${seated}` : 'Para empezar: 2, 4 o 6 sentados'}
          </button>
        ) : (
          <p className="note">
            {info.isAudience ? 'Estás mirando. Tocá una silla libre para jugar. ' : ''}
            {canStart ? 'Esperando que empiece quien creó la mesa.' : 'Para empezar tiene que haber 2, 4 o 6 sentados.'}
          </p>
        )}
      </section>

      <Settings
        config={info.config}
        seated={seated}
        editable={!info.isScreen}
        lastChange={info.lastChange}
        change={(o: Partial<TableOptions>) => room.send('configure', o)}
      />

      <section className="panel">
        <h2 className="subtitle">Mesa en una pantalla</h2>
        <p className="note">
          Abrí este link en una tele, tablet o compu para ver ahí las cartas jugadas. En los celulares queda solo la mano.
        </p>
        <a className="screen-link" href={screenLink} target="_blank" rel="noopener">
          {screenLink}
        </a>
        <button className="button" onClick={copyScreenLink}>
          {screenLinkCopied ? 'Link copiado' : 'Copiar link de la pantalla'}
        </button>
        {info.hasScreen && <p className="note">Hay una pantalla conectada.</p>}
      </section>

      <button className="button-link" onClick={leave}>
        Salir de la mesa
      </button>
    </main>
  );
}
