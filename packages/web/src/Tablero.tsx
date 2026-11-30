// La mesa en una pantalla compartida (tele, tablet, compu): se ve todo lo público, ninguna mano.

import type { Equipo, InfoMesa, Vista } from '@truco/engine';
import { QRCodeSVG } from 'qrcode.react';
import { Carta, Dorso } from './Carta.tsx';
import { TantosDeTodos, ganadorEnvido } from './Anotador.tsx';
import { selloActual } from './Mesa.tsx';
import { malasBuenas, textoAnotacion, textoEvento, textoPartida } from './textos.ts';

function nombresEquipo(v: Vista | null, info: InfoMesa, eq: Equipo): string {
  const nombres = v
    ? v.jugadores.filter((j) => j.equipo === eq).map((j) => j.nombre)
    : info.asientos.filter((a, i) => a && i % 2 === eq).map((a) => a!.nombre);
  return nombres.join(' y ') || `Pareja ${eq + 1}`;
}

export function Tablero({ info }: { info: InfoMesa }) {
  const v = info.vista;
  const link = `${location.origin}${location.pathname}?mesa=${info.codigo}`;

  if (!v) {
    const faltan = info.asientos.filter((a) => a === null).length;
    return (
      <main className="tablero tablero-espera">
        <div className="tablero-invitacion">
          <p className="tablero-etiqueta">Para sentarte, escaneá o entrá con el código</p>
          <p className="codigo-grande tablero-codigo">{info.codigo}</p>
          <div className="qr">
            <QRCodeSVG value={link} size={260} bgColor="#FBF8F1" fgColor="#221C18" marginSize={2} />
          </div>
        </div>
        <ol className="asientos tablero-asientos">
          {info.asientos.map((a, i) => (
            <li key={i} className={a ? '' : 'asiento-libre'}>
              <span className={`marca-equipo equipo-${i % 2}`} aria-hidden />
              <span className="asiento-nombre">{a ? a.nombre : 'Libre'}</span>
            </li>
          ))}
          <li className="tablero-falta">
            {faltan > 0 ? `Faltan ${faltan}` : 'Listos: quien creó la mesa puede empezar'}
          </li>
        </ol>
      </main>
    );
  }

  const m = v.mano;
  const sello = selloActual(v);
  const eventos = m.eventos
    .map((e) => textoEvento(e, v))
    .filter((t): t is string => t !== null)
    .slice(-4);
  const fin = m.fin;

  return (
    <main className="tablero">
      <header className="tablero-marcador">
        {([0, 1] as const).map((eq) => (
          <div key={eq} className="tablero-equipo">
            <span className={`marca-equipo equipo-${eq}`} aria-hidden />
            <span className="tablero-equipo-nombre">{nombresEquipo(v, info, eq)}</span>
            <strong>{v.puntos[eq]}</strong>
            <small className="malas-buenas">{malasBuenas(v.puntos[eq], v.config.puntosParaGanar)}</small>
          </div>
        ))}
        <span className="a-cuanto">
          Mano {m.numero}, a {textoPartida(v.config.puntosParaGanar)}
        </span>
      </header>

      <ul className="tablero-jugadores">
        {v.jugadores.map((j, i) => (
          <li key={i} className={`rival ${m.turno === i && !fin ? 'rival-turno' : ''}`}>
            <span className="rival-nombre">
              <span className={`marca-equipo equipo-${j.equipo}`} aria-hidden />
              {j.nombre}
              {m.mano === i && <span className="tablero-es-mano"> (mano)</span>}
            </span>
            <span className="rival-cartas">
              {Array.from({ length: j.cartasEnMano }, (_, k) => (
                <Dorso key={k} />
              ))}
            </span>
            {info.asientos[i] && !info.asientos[i]!.conectado && <span className="asiento-estado">sin conexión</span>}
          </li>
        ))}
      </ul>

      <section className="pano tablero-pano" aria-label="Mesa">
        <div className="bazas">
          {[0, 1, 2].map((i) => {
            const b = m.bazas[i];
            const res =
              b?.resultado == null ? '' : b.resultado === 'parda' ? 'Parda' : `Para ${nombresEquipo(v, info, b.resultado)}`;
            return (
              <div className="baza" key={i}>
                <span className="baza-numero">{i + 1}ª</span>
                <div className="tablero-baza-cartas">
                  {b?.jugadas.map((j) => (
                    <figure key={j.jugador} className="jugada">
                      <Carta carta={j.carta} />
                      <figcaption>{v.jugadores[j.jugador]?.nombre}</figcaption>
                    </figure>
                  ))}
                </div>
                {res && <span className="baza-resultado">{res}</span>}
              </div>
            );
          })}
        </div>
        {sello && (
          <div className={`sello sello-${sello.tipo} tablero-sello`} key={sello.clave}>
            <span className="sello-quien">{sello.quien}</span>
            <span className="sello-texto">{sello.texto}</span>
          </div>
        )}
      </section>

      <footer className="tablero-pie">
        {m.aAnotar && !fin ? (
          <>
            <p className="tablero-fin">Anotando los puntos…</p>
            <TantosDeTodos v={v} resaltar={ganadorEnvido(v)?.jugador ?? null} />
          </>
        ) : fin?.motivo === 'anotado' && v.ganador === null ? (
          <p className="tablero-fin">{textoAnotacion(v, (eq) => nombresEquipo(v, info, eq))}</p>
        ) : fin ? (
          <p className="tablero-fin">
            {v.ganador !== null
              ? `¡Ganaron ${nombresEquipo(v, info, v.ganador)}!`
              : `Mano para ${nombresEquipo(v, info, fin.ganador)}${fin.puntos ? `: ${fin.puntos} ${fin.puntos === 1 ? 'punto' : 'puntos'}` : ''}`}
          </p>
        ) : (
          <ul className="eventos tablero-eventos">
            {eventos.map((t, i) => (
              <li key={`${m.eventos.length}-${i}`}>{t}</li>
            ))}
          </ul>
        )}
      </footer>
    </main>
  );
}
