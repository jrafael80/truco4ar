// Configuración de la mesa en la sala de espera: todos la ven mientras se suma
// la gente; la cambia quien creó la mesa.

import type { Config, OpcionesMesa } from '@truco/engine';

export function Configuracion({
  config,
  sentados,
  editable,
  cambiar,
  ultimoCambio = null,
}: {
  config: Config;
  sentados: number;
  editable: boolean;
  ultimoCambio?: { nombre: string; texto: string } | null;
  cambiar: (o: Partial<OpcionesMesa>) => void;
}) {
  const mitad = config.puntosParaGanar / 2;
  const pica = config.picaPica ?? null;

  function Elegir<T>({ valor, actual, texto, enviar }: { valor: T; actual: T; texto: string; enviar: Partial<OpcionesMesa> }) {
    return (
      <button
        type="button"
        className="opcion"
        aria-pressed={valor === actual}
        disabled={!editable}
        onClick={() => cambiar(enviar)}
      >
        {texto}
      </button>
    );
  }

  return (
    <section className="panel configuracion" aria-label="Configuración de la mesa">
      <h2 className="subtitulo">Cómo se juega</h2>
      <p className="nota">Cualquiera de la mesa la puede cambiar mientras se suma la gente.</p>
      {ultimoCambio && (
        <p className="ultimo-cambio" role="status">
          {ultimoCambio.nombre} puso: {ultimoCambio.texto}
        </p>
      )}

      <fieldset className="opciones opciones-3">
        <legend>Se juega a</legend>
        {([30, 24, 18] as const).map((p) => (
          <Elegir key={p} valor={p} actual={config.puntosParaGanar} texto={`${p / 2} y ${p / 2}`} enviar={{ pointsToWin: p }} />
        ))}
        <p className="nota opciones-nota">Malas y buenas.</p>
      </fieldset>

      <fieldset className="opciones">
        <legend>Mazo</legend>
        <Elegir valor={true} actual={config.sinSotas === true} texto="Sin sotas" enviar={{ sinSotas: true }} />
        <Elegir valor={false} actual={config.sinSotas === true} texto="Con sotas" enviar={{ sinSotas: false }} />
      </fieldset>

      <fieldset className="opciones">
        <legend>Flor</legend>
        <Elegir valor={false} actual={config.flor === true} texto="Sin flor" enviar={{ flor: false }} />
        <Elegir valor={true} actual={config.flor === true} texto="Con flor" enviar={{ flor: true }} />
      </fieldset>

      <fieldset className="opciones">
        <legend>Modo de juego</legend>
        <Elegir valor="voz" actual={config.cantos ?? 'voz'} texto="Puntos declarados" enviar={{ cantos: 'voz' }} />
        <Elegir valor="sistema" actual={config.cantos ?? 'voz'} texto="Canto declarado" enviar={{ cantos: 'sistema' }} />
        <p className="nota opciones-nota">
          {config.cantos === 'sistema'
            ? 'Cada canto se toca en el celular y los puntos se calculan solos. Sirve para jugar a distancia.'
            : 'Se canta en voz alta, como con cartas. Al cerrar cada mano se anotan los puntos.'}
        </p>
      </fieldset>

      {sentados === 6 && (
        <fieldset className="opciones">
          <legend>Pica-pica</legend>
          <Elegir
            valor={true}
            actual={pica !== null}
            texto="Con pica-pica"
            enviar={{ picaPica: pica ?? { desde: Math.min(5, mitad), hasta: mitad + Math.min(5, mitad) } }}
          />
          <Elegir valor={false} actual={pica !== null} texto="Solo redondo" enviar={{ picaPica: null }} />
          {pica && (
            <div className="rango-pica">
              <label>
                Desde las
                <select
                  value={pica.desde}
                  disabled={!editable}
                  onChange={(e) => cambiar({ picaPica: { ...pica, desde: Number(e.target.value) } })}
                >
                  {Array.from({ length: mitad + 1 }, (_, i) => (
                    <option key={i} value={i}>
                      {i}
                    </option>
                  ))}
                </select>
                malas
              </label>
              <label>
                hasta las
                <select
                  value={pica.hasta - mitad}
                  disabled={!editable}
                  onChange={(e) => cambiar({ picaPica: { ...pica, hasta: mitad + Number(e.target.value) } })}
                >
                  {Array.from({ length: mitad }, (_, i) => (
                    <option key={i + 1} value={i + 1}>
                      {i + 1}
                    </option>
                  ))}
                </select>
                buenas
              </label>
              <p className="nota">Se alterna una mano redonda y una de pica-pica: cada uno juega contra el de enfrente.</p>
            </div>
          )}
        </fieldset>
      )}
    </section>
  );
}
