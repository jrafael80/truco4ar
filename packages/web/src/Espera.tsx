import type { Room } from '@colyseus/sdk';
import type { InfoMesa } from '@truco/engine';
import { QRCodeSVG } from 'qrcode.react';
import { useState } from 'react';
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

  const equipos = info.config.jugadores === 4;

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
        </h2>
        <ol className="asientos">
          {info.asientos.map((a, i) => (
            <li key={i} className={a ? '' : 'asiento-libre'}>
              <span className={`marca-equipo equipo-${i % 2}`} aria-hidden />
              <span className="asiento-nombre">
                {a ? a.nombre : 'Libre'}
                {i === info.yo && ' (vos)'}
              </span>
              {equipos && <span className="asiento-equipo">Pareja {(i % 2) + 1}</span>}
              {a && !a.conectado && <span className="asiento-estado">sin conexión</span>}
            </li>
          ))}
        </ol>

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
