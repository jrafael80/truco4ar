// La mesa en una pantalla compartida (tele, tablet, compu): se ve todo lo público, ninguna mano.

import type { Equipo, InfoMesa, Vista } from '@truco/engine';
import { QRCodeSVG } from 'qrcode.react';
import { Carta } from './Carta.tsx';
import { MesaRedonda } from './MesaRedonda.tsx';
import { Palitos } from './Palitos.tsx';
import { equiposPrevistos } from './Espera.tsx';
import { TantosDeTodos, ganadorEnvido } from './Anotador.tsx';
import { selloActual } from './Mesa.tsx';
import { malasBuenas, textoAnotacion, textoEvento, textoPartida } from './textos.ts';

function nombresEquipo(v: Vista | null, info: InfoMesa, eq: Equipo): string {
  const nombres = v && !v.pica
    ? v.jugadores.filter((j) => j.equipo === eq).map((j) => j.nombre)
    : info.asientos.filter((a, i) => a && i % 2 === eq).map((a) => a!.nombre);
  if (nombres.length === 0) return `Pareja ${eq + 1}`;
  return nombres.length === 1 ? nombres[0]! : `${nombres.slice(0, -1).join(', ')} y ${nombres.at(-1)}`;
}

export function Tablero({ info }: { info: InfoMesa }) {
  const v = info.vista;
  const link = `${location.origin}${location.pathname}?mesa=${info.codigo}`;

  if (!v) {
    const sentados = info.asientos.filter((a) => a !== null).length;
    const equipos = equiposPrevistos(info.asientos);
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
              {equipos[i] !== null && <span className={`marca-equipo equipo-${equipos[i]}`} aria-hidden />}
              <span className="asiento-nombre">{a ? a.nombre : 'Libre'}</span>
            </li>
          ))}
          <li className="tablero-falta">
            {[2, 4, 6].includes(sentados) ? `${sentados} sentados: se puede empezar` : `${sentados} sentados`}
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
            <Palitos puntos={v.puntos[eq]} total={v.config.puntosParaGanar} />
            <small className="malas-buenas">{malasBuenas(v.puntos[eq], v.config.puntosParaGanar)}</small>
          </div>
        ))}
        <span className="a-cuanto">
          Mano {m.numero}, a {textoPartida(v.config.puntosParaGanar)}
        </span>
      </header>

      {v.pica ? (
        <DuelosPica v={v} info={info} />
      ) : (
      <>
      <MesaRedonda
        tam="grande"
        sillas={v.jugadores.map((j, i) => ({
          nombre: j.nombre,
          equipo: j.equipo,
          conectado: info.asientos[i]?.conectado,
          cartas: j.cartasEnMano,
        }))}
        abajo={0}
        turno={fin || m.aAnotar ? null : m.turno}
        lead={m.lead}
        reparte={m.reparte}
      />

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
      </>
      )}
    </main>
  );
}

/** Pica-pica en la tele: los tres duelos, cada uno con sus bazas. */
function DuelosPica({ v, info }: { v: Vista; info: InfoMesa }) {
  const pica = v.pica!;
  return (
    <section className="duelos-pica" aria-label="Pica-pica">
      <h2 className="duelos-pica-titulo">Pica-pica</h2>
      <div className="duelos-pica-grilla">
        {pica.duelos.map((d) => {
          const dv = d.vista;
          const m = dv.mano;
          const turno = m.fin || m.aAnotar ? null : m.turno;
          return (
            <article key={d.asientos.join('-')} className="duelo">
              <header className="duelo-nombres">
                {dv.jugadores.map((j, i) => (
                  <span key={i} className={turno === i ? 'duelo-turno' : ''}>
                    <span className={`marca-equipo equipo-${j.equipo}`} aria-hidden />
                    {j.nombre}
                    {m.lead === i && <small> (mano)</small>}
                    {info.asientos[d.asientos[i]!] && !info.asientos[d.asientos[i]!]!.conectado && <small> sin conexión</small>}
                  </span>
                ))}
              </header>
              <div className="duelo-bazas">
                {m.bazas.map((b, k) => (
                  <div key={k} className="duelo-baza">
                    {b.jugadas.map((j) => (
                      <Carta key={j.jugador} carta={j.carta} chica />
                    ))}
                  </div>
                ))}
              </div>
              <p className="duelo-estado">
                {m.fin
                  ? m.fin.motivo === 'anotado'
                    ? textoAnotacion(dv, (eq) => dv.jugadores.find((j) => j.equipo === eq)?.nombre ?? '')
                    : `Para ${dv.jugadores.find((j) => j.equipo === m.fin!.ganador)?.nombre}: ${m.fin.puntos}`
                  : m.aAnotar
                    ? 'Anotando…'
                    : ''}
              </p>
            </article>
          );
        })}
      </div>
      {pica.terminado && v.ganador === null && (
        <p className="tablero-fin">
          Pica-pica: {nombresEquipo(v, info, 0)} {pica.puntosMano[0]}, {nombresEquipo(v, info, 1)} {pica.puntosMano[1]}
        </p>
      )}
      {v.ganador !== null && <p className="tablero-fin">¡Ganaron {nombresEquipo(v, info, v.ganador)}!</p>}
    </section>
  );
}
