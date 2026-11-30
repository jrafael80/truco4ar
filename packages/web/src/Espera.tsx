import type { Room } from '@colyseus/sdk';
import type { InfoMesa } from '@truco/engine';
import { QRCodeSVG } from 'qrcode.react';
import { useState } from 'react';
import { MesaRedonda } from './MesaRedonda.tsx';
import { textoPartida } from './textos.ts';

export function Espera({ info, room, salir }: { info: InfoMesa; room: Room; salir: () => void }) {
  const link = `${location.origin}${location.pathname}?mesa=${info.codigo}`;
  const faltan = info.asientos.filter((a) => a === null).length;
  const [copiado, setCopiado] = useState(false);

  async function compartir() {
    const datos = { title: 'Truco', text: `Sumate a la mesa ${info.codigo}`, url: link };
    try {
      if (navigator.share) return await navigator.share(datos);
      await navigator.clipboard.writeText(link);
      setCopiado(true);
    } catch {
      // Compartir cancelado: no pasa nada.
    }
  }

  const equipos = info.config.jugadores > 2;

  return (
    <main className="espera">
      <section className="panel espera-codigo">
        <p>Mesa</p>
        <p className="codigo-grande" aria-label={`Código ${info.codigo.split('').join(' ')}`}>
          {info.codigo}
        </p>
        <div className="qr">
          <QRCodeSVG value={link} size={176} bgColor="#FBF8F1" fgColor="#221C18" marginSize={2} />
        </div>
        <button className="boton" onClick={compartir}>
          {copiado ? 'Link copiado' : 'Compartir link'}
        </button>
      </section>

      <section className="panel">
        <h2 className="subtitulo">
          {info.config.jugadores} jugadores, a {textoPartida(info.config.puntosParaGanar)}
          {info.config.sinSotas && ', sin sotas'}
          {info.config.flor && ', con flor'}
          {info.config.picaPica &&
            `, pica-pica de las ${info.config.picaPica.desde} malas a las ${info.config.picaPica.hasta - info.config.puntosParaGanar / 2} buenas`}
        </h2>
        <div className="asientos">
          <MesaRedonda
            sillas={info.asientos.map((a, i) => ({
              nombre: a?.nombre ?? null,
              equipo: (i % 2) as 0 | 1,
              conectado: a?.conectado,
            }))}
            abajo={info.yo ?? 0}
            yo={info.yo}
            mano={0}
            alElegir={info.yo !== null ? (i) => room.send('sentarse', i) : undefined}
          />
          <p className="nota">
            {equipos ? 'Las parejas se sientan alternadas. ' : ''}Se juega hacia la derecha. Tocá un lugar libre para cambiarte.
          </p>
        </div>

        {info.soyAnfitrion ? (
          <button className="boton boton-principal" disabled={faltan > 0} onClick={() => room.send('empezar')}>
            {faltan > 0 ? `Esperando ${faltan === 1 ? 'a 1 jugador' : `a ${faltan} jugadores`}` : 'Empezar'}
          </button>
        ) : (
          <p className="nota">{faltan > 0 ? 'Esperando que se sienten todos.' : 'Esperando que empiece quien creó la mesa.'}</p>
        )}
      </section>

      <section className="panel">
        <h2 className="subtitulo">Mesa en una pantalla</h2>
        <p className="nota">
          Abrí este link en una tele, tablet o compu para ver ahí las cartas jugadas. En los celulares queda solo la mano.
        </p>
        <p className="link-pantalla">{`${location.host}${location.pathname}?mesa=${info.codigo}&pantalla=1`}</p>
        {info.hayPantalla && <p className="nota">Hay una pantalla conectada.</p>}
      </section>

      <button className="boton-texto" onClick={salir}>
        Salir de la mesa
      </button>
    </main>
  );
}
