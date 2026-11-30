import type { Room } from '@colyseus/sdk';
import type { InfoMesa, OpcionesMesa } from '@truco/engine';
import { QRCodeSVG } from 'qrcode.react';
import { useState } from 'react';
import { Configuracion } from './Configuracion.tsx';
import { MesaRedonda } from './MesaRedonda.tsx';
import { textoPartida } from './textos.ts';

/** Equipo que le tocaría a cada silla si se empieza ahora: alternado entre los sentados, en orden. */
export function equiposPrevistos(asientos: InfoMesa['asientos']): (0 | 1 | null)[] {
  let k = 0;
  return asientos.map((a) => (a ? ((k++ % 2) as 0 | 1) : null));
}

export function Espera({ info, room, salir }: { info: InfoMesa; room: Room; salir: () => void }) {
  const link = `${location.origin}${location.pathname}?mesa=${info.codigo}`;
  const sentados = info.asientos.filter((a) => a !== null).length;
  const puedeEmpezar = [2, 4, 6].includes(sentados);
  const equipos = equiposPrevistos(info.asientos);
  const linkPantalla = `${link}&pantalla=1`;
  const [copiado, setCopiado] = useState(false);
  const [copiadoPantalla, setCopiadoPantalla] = useState(false);

  async function copiarPantalla() {
    try {
      await navigator.clipboard.writeText(linkPantalla);
      setCopiadoPantalla(true);
    } catch {
      // Sin portapapeles: queda el link para tocar o copiar a mano.
    }
  }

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
          {sentados} {sentados === 1 ? 'sentado' : 'sentados'}, a {textoPartida(info.config.puntosParaGanar)}
        </h2>
        <div className="asientos">
          <MesaRedonda
            sillas={info.asientos.map((a, i) => ({
              nombre: a?.nombre ?? null,
              equipo: equipos[i] ?? null,
              conectado: a?.conectado,
            }))}
            abajo={info.yo ?? 0}
            yo={info.yo}
            alElegir={(i) => room.send('sentarse', i)}
          />
          <p className="nota">
            Se juega con los sentados (2, 4 o 6), hacia la derecha; los equipos quedan alternados. Tocá una silla libre para
            sentarte o cambiarte.
          </p>
          {info.yo !== null && (
            <button className="boton-texto" onClick={() => room.send('pararse')}>
              Pararme y mirar
            </button>
          )}
        </div>

        {info.audiencia.length > 0 && (
          <p className="audiencia">
            <strong>Mirando:</strong> {info.audiencia.map((a) => a.nombre).join(', ')}
          </p>
        )}

        {info.soyAnfitrion ? (
          <button className="boton boton-principal" disabled={!puedeEmpezar} onClick={() => room.send('empezar')}>
            {puedeEmpezar ? `Empezar con ${sentados}` : 'Para empezar: 2, 4 o 6 sentados'}
          </button>
        ) : (
          <p className="nota">
            {info.soyAudiencia ? 'Estás mirando. Tocá una silla libre para jugar. ' : ''}
            {puedeEmpezar ? 'Esperando que empiece quien creó la mesa.' : 'Para empezar tiene que haber 2, 4 o 6 sentados.'}
          </p>
        )}
      </section>

      <Configuracion
        config={info.config}
        sentados={sentados}
        editable={!info.soyPantalla}
        ultimoCambio={info.ultimoCambio}
        cambiar={(o: Partial<OpcionesMesa>) => room.send('configurar', o)}
      />

      <section className="panel">
        <h2 className="subtitulo">Mesa en una pantalla</h2>
        <p className="nota">
          Abrí este link en una tele, tablet o compu para ver ahí las cartas jugadas. En los celulares queda solo la mano.
        </p>
        <a className="link-pantalla" href={linkPantalla} target="_blank" rel="noopener">
          {linkPantalla}
        </a>
        <button className="boton" onClick={copiarPantalla}>
          {copiadoPantalla ? 'Link copiado' : 'Copiar link de la pantalla'}
        </button>
        {info.hayPantalla && <p className="nota">Hay una pantalla conectada.</p>}
      </section>

      <button className="boton-texto" onClick={salir}>
        Salir de la mesa
      </button>
    </main>
  );
}
