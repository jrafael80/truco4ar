import type { Room } from '@colyseus/sdk';
import { useState } from 'react';
import type { AccionCliente, Anotacion, Baza, Equipo, InfoMesa, Vista } from '@truco/engine';
import { Anotador } from './Anotador.tsx';
import { Carta } from './Carta.tsx';
import { MesaRedonda } from './MesaRedonda.tsx';
import { Palitos } from './Palitos.tsx';
import { CANTO_TRUCO, NOMBRE_ENVIDO, NOMBRE_FLOR, NOMBRE_TRUCO, textoFlor, malasBuenas, textoPartida, textoAnotacion, textoEnvido, textoEvento, textoFinMano } from './textos.ts';

export function Mesa({ info, room }: { info: InfoMesa; room: Room }) {
  const v = info.vista!;
  // En el pica-pica la vista es la de mi duelo: yo es mi lugar en el duelo.
  const yo = v.yo;
  const asientoDe = (i: number) => (v.pica ? v.pica.asientos[i]! : i);
  const miEquipo: Equipo = yo === null ? 0 : ((yo % 2) as Equipo);
  const enviar = (a: AccionCliente) => room.send('accion', a);
  const a = v.acciones;
  const m = v.mano;

  // Con una pantalla compartida conectada, el celular muestra solo la mano (salvo que se pida ver la mesa).
  const [verMesa, setVerMesa] = useState(false);
  const soloMano = info.hayPantalla && !verMesa;
  // Modo puntos declarados
  const [confirmar, setConfirmar] = useState<'cierre' | 'mazo' | null>(null);
  const [corrigiendo, setCorrigiendo] = useState(false);
  const aVivaVoz = v.config.cantos === 'voz';
  const miro = yo === null;
  const nombreEquipo = (eq: Equipo) => (miro ? `pareja ${eq + 1}` : eq === miEquipo ? 'nosotros' : 'ellos');
  const anotar = (anotacion: Anotacion) => {
    enviar({ tipo: 'anotar', anotacion });
    setCorrigiendo(false);
  };

  const sello = selloActual(v);
  const eventos = m.eventos
    .map((e) => textoEvento(e, v))
    .filter((t): t is string => t !== null)
    .slice(-3);

  return (
    <main className="mesa">
      <header className="marcador" aria-label="Puntaje">
        <div className="tanteador">
          <span>{miro ? 'Pareja 1' : 'Nosotros'}</span>
          <strong>{v.puntos[miEquipo]}</strong>
          <Palitos puntos={v.puntos[miEquipo]} total={v.config.puntosParaGanar} />
          <small className="malas-buenas">{malasBuenas(v.puntos[miEquipo], v.config.puntosParaGanar)}</small>
        </div>
        <div className="a-cuanto">{textoPartida(v.config.puntosParaGanar)}</div>
        <div className="tanteador">
          <span>{miro ? 'Pareja 2' : 'Ellos'}</span>
          <strong>{v.puntos[(1 - miEquipo) as Equipo]}</strong>
          <Palitos puntos={v.puntos[(1 - miEquipo) as Equipo]} total={v.config.puntosParaGanar} />
          <small className="malas-buenas">{malasBuenas(v.puntos[(1 - miEquipo) as Equipo], v.config.puntosParaGanar)}</small>
        </div>
      </header>

      {miro && <p className="nota aviso-mirando">Estás mirando la partida.</p>}
      {v.pica && <AvisoPica v={v} />}
      <MesaRedonda
        sillas={v.jugadores.map((j, i) => ({
          nombre: j.nombre,
          equipo: j.equipo,
          conectado: info.asientos[asientoDe(i)]?.conectado,
          cartas: i === yo ? undefined : j.cartasEnMano,
        }))}
        abajo={yo ?? 0}
        yo={yo}
        turno={m.fin || m.aAnotar ? null : m.turno}
        lead={m.lead}
        reparte={m.reparte}
      />

      <section className={`pano ${soloMano ? 'pano-compacto' : ''}`} aria-label="Mesa">
        {!soloMano && (
        <div className={`bazas ${v.jugadores.length > 2 ? 'bazas-muchas' : ''}`}>
          {[0, 1, 2].map((i) => (
            <ColumnaBaza key={i} numero={i + 1} baza={m.bazas[i]} v={v} miEquipo={miEquipo} />
          ))}
        </div>
        )}
        {soloMano && !sello && <p className="nota pano-aviso">La mesa está en la pantalla compartida.</p>}
        {sello && (
          <div className={`sello sello-${sello.tipo}`} role="status" key={sello.clave}>
            <span className="sello-quien">{sello.quien}</span>
            <span className="sello-texto">{sello.texto}</span>
          </div>
        )}
      </section>

      {info.hayPantalla && (
        <button className="boton-texto boton-ver-mesa" onClick={() => setVerMesa(!verMesa)}>
          {verMesa ? 'Mostrar solo mi mano' : 'Ver la mesa acá también'}
        </button>
      )}

      <p className="estado" role="status">
        {textoEstado(v, yo)}
      </p>
      {eventos.length > 0 && (
        <ul className="eventos" aria-label="Últimas jugadas">
          {eventos.map((t, i) => (
            <li key={`${m.numero}-${m.eventos.length}-${i}`}>{t}</li>
          ))}
        </ul>
      )}

      <section className="mi-mano" aria-label="Tus cartas">
        {v.miMano.map((c) => (
          <Carta
            key={`${c.numero}-${c.palo}`}
            carta={c}
            onClick={() => enviar({ tipo: 'jugarCarta', carta: c })}
            deshabilitada={!a.jugarCarta}
          />
        ))}
      </section>

      <nav className="acciones" aria-label="Acciones">
        {a.flor.map((canto) => (
          <button key={canto} className="boton boton-canto" onClick={() => enviar({ tipo: 'cantarFlor', canto })}>
            {NOMBRE_FLOR[canto]}
          </button>
        ))}
        {a.responder && (
          <>
            {a.quiero && (
              <button className="boton boton-principal" onClick={() => enviar({ tipo: 'responder', quiero: true })}>
                Quiero
              </button>
            )}
            <button className="boton" onClick={() => enviar({ tipo: 'responder', quiero: false })}>
              {m.flor.pendiente ? 'Con flor me achico' : 'No quiero'}
            </button>
          </>
        )}
        {a.truco && (
          <button className="boton boton-canto" onClick={() => enviar({ tipo: 'cantarTruco' })}>
            {NOMBRE_TRUCO[a.truco]}
          </button>
        )}
        {a.envido.map((canto) => (
          <button key={canto} className="boton boton-envido" onClick={() => enviar({ tipo: 'cantarEnvido', canto })}>
            {NOMBRE_ENVIDO[canto]}
          </button>
        ))}
        {aVivaVoz && confirmar && (
          <>
            <button
              className="boton boton-principal"
              onClick={() => {
                enviar({ tipo: confirmar === 'mazo' ? 'irseAlMazo' : 'cerrarMano' });
                setConfirmar(null);
              }}
            >
              {confirmar === 'mazo' ? 'Sí, me voy al mazo' : 'Sí, terminó'}
            </button>
            <button className="boton" onClick={() => setConfirmar(null)}>
              Seguir jugando
            </button>
          </>
        )}
        {aVivaVoz && !confirmar && a.irseAlMazo && (
          <button className="boton" onClick={() => setConfirmar('mazo')}>
            Me voy al mazo
          </button>
        )}
        {aVivaVoz && !confirmar && a.cerrarMano && (
          <button className="boton" onClick={() => setConfirmar('cierre')}>
            No quiero / terminó la mano
          </button>
        )}
        {!aVivaVoz && a.irseAlMazo && (
          <button className="boton boton-tenue" onClick={() => enviar({ tipo: 'irseAlMazo' })}>
            Me voy al mazo
          </button>
        )}
      </nav>

      {a.anotar && (!m.fin || corrigiendo) && (
        <div className="cartel-fin">
          <Anotador v={v} miEquipo={miEquipo} anotar={anotar} cancelar={m.fin ? () => setCorrigiendo(false) : undefined} />
        </div>
      )}
      {v.mano.aAnotar && !m.fin && !a.anotar && <p className="estado">Anotando los puntos…</p>}

      {m.fin && v.ganador === null && !corrigiendo && (
        <div className="cartel-fin" role="dialog" aria-label="Fin de la mano">
          <div className="panel">
            <p className="cartel-titulo">
              {m.fin.motivo === 'anotado' ? textoAnotacion(v, nombreEquipo) : textoFinMano(v, miEquipo)}
            </p>
            {textoEnvido(v, miEquipo) && <p>{textoEnvido(v, miEquipo)}</p>}
            {textoFlor(v, miEquipo) && <p>{textoFlor(v, miEquipo)}</p>}
            {v.pica && !v.pica.terminado && <p className="nota">Esperando que terminen los otros duelos.</p>}
            {v.pica?.terminado && (
              <p>
                Pica-pica: nosotros {v.pica.puntosMano[miEquipo]}, ellos {v.pica.puntosMano[(1 - miEquipo) as Equipo]}
              </p>
            )}
            {a.anotar && (
              <button className="boton-texto" onClick={() => setCorrigiendo(true)}>
                Corregir lo anotado
              </button>
            )}
            {a.siguienteMano && (
              <button className="boton boton-principal" onClick={() => enviar({ tipo: 'siguienteMano' })}>
                Siguiente mano
              </button>
            )}
          </div>
        </div>
      )}

      {v.ganador !== null && !corrigiendo && (
        <div className="cartel-fin" role="dialog" aria-label="Fin de la partida">
          <div className="panel">
            <p className="titulo-cartel cartel-ganador">{v.ganador === miEquipo ? '¡Ganamos!' : 'Ganaron ellos'}</p>
            <p>
              {v.puntos[miEquipo]} a {v.puntos[(1 - miEquipo) as Equipo]}
            </p>
            {textoEnvido(v, miEquipo) && <p>{textoEnvido(v, miEquipo)}</p>}
            {textoFlor(v, miEquipo) && <p>{textoFlor(v, miEquipo)}</p>}
            {aVivaVoz && textoAnotacion(v, nombreEquipo) && <p>{textoAnotacion(v, nombreEquipo)}</p>}
            {a.anotar && (
              <button className="boton-texto" onClick={() => setCorrigiendo(true)}>
                Corregir lo anotado
              </button>
            )}
            {info.soyAnfitrion ? (
              <>
                <button className="boton boton-principal" onClick={() => room.send('empezar')}>
                  Jugar otra
                </button>
                <button className="boton" onClick={() => room.send('volverASala')}>
                  Volver a la sala (cambiar lugares)
                </button>
              </>
            ) : (
              <p className="nota">Quien creó la mesa puede empezar otra.</p>
            )}
          </div>
        </div>
      )}
    </main>
  );
}

export function ColumnaBaza({ numero, baza, v, miEquipo }: { numero: number; baza?: Baza; v: Vista; miEquipo: Equipo }) {
  const resultado =
    baza?.resultado == null
      ? ''
      : baza.resultado === 'parda'
        ? 'Parda'
        : baza.resultado === miEquipo
          ? 'Nuestra'
          : 'De ellos';
  return (
    <div className="baza">
      <span className="baza-numero">{numero}ª</span>
      <div className="baza-cartas">
        {baza?.jugadas.map((j) => (
          <figure key={j.jugador} className="jugada">
            <Carta carta={j.carta} chica />
            <figcaption>{v.jugadores[j.jugador]?.nombre}</figcaption>
          </figure>
        ))}
      </div>
      {resultado && <span className={`baza-resultado ${resultado === 'Nuestra' ? 'baza-nuestra' : ''}`}>{resultado}</span>}
    </div>
  );
}

export function selloActual(v: Vista): { tipo: string; texto: string; quien: string; clave: string } | null {
  const m = v.mano;
  const nombre = (j: number) => v.jugadores[j]?.nombre ?? '';
  if (m.flor.pendiente) {
    const ultimo = m.flor.cadena[m.flor.cadena.length - 1]!;
    return {
      tipo: 'envido',
      texto: `¡${NOMBRE_FLOR[ultimo]}!`,
      quien: nombre(m.flor.pendiente.jugador),
      clave: `f${m.flor.cadena.length}`,
    };
  }
  if (m.envido.pendiente) {
    const ultimo = m.envido.cadena[m.envido.cadena.length - 1]!;
    return {
      tipo: 'envido',
      texto: `¡${NOMBRE_ENVIDO[ultimo]}!`,
      quien: nombre(m.envido.pendiente.jugador),
      clave: `e${m.envido.cadena.length}`,
    };
  }
  if (m.truco.pendiente) {
    return {
      tipo: 'truco',
      texto: CANTO_TRUCO[m.truco.pendiente.nivel],
      quien: nombre(m.truco.pendiente.jugador),
      clave: `t${m.truco.pendiente.nivel}`,
    };
  }
  return null;
}

function textoEstado(v: Vista, yo: number | null): string {
  const m = v.mano;
  if (v.ganador !== null || m.fin) return '';
  if (m.truco.pendiente || m.envido.pendiente || m.flor.pendiente) {
    return v.acciones.responder ? 'Te cantaron: ¿querés?' : 'Esperando la respuesta';
  }
  if (m.turno === yo) return 'Te toca';
  return `Juega ${v.jugadores[m.turno]?.nombre}`;
}

/** Mano de pica-pica: contra quién juego y cómo van los otros duelos. */
function AvisoPica({ v }: { v: Vista }) {
  const pica = v.pica!;
  const rival = v.jugadores[1 - (v.yo ?? 0)]?.nombre;
  return (
    <section className="aviso-pica" aria-label="Pica-pica">
      <p className="aviso-pica-titulo">
        Pica-pica{v.yo !== null ? `: vos contra ${rival}` : ''}
      </p>
      <ul className="aviso-pica-duelos">
        {pica.duelos.map((d) => {
          const dv = d.vista;
          const nombres = dv.jugadores.map((j) => j.nombre).join(' – ');
          const estado = dv.mano.fin ? 'terminó' : dv.mano.aAnotar ? 'anotando' : `${dv.mano.bazas.length}ª baza`;
          return (
            <li key={d.asientos.join('-')} className={d.asientos.join() === pica.asientos.join() ? 'aviso-pica-mio' : ''}>
              {nombres} <small>{estado}</small>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
