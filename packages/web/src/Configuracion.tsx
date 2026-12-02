// Configuración de la mesa en la sala de espera: todos la ven mientras se suma
// la gente; la cambia quien creó la mesa.

import type { Config, TableOptions } from '@truco/engine';

export function Settings({
  config,
  seated: seated,
  editable,
  change: change,
  lastChange: lastChange = null,
}: {
  config: Config;
  seated: number;
  editable: boolean;
  lastChange?: { name: string; text: string } | null;
  change: (o: Partial<TableOptions>) => void;
}) {
  const half = config.pointsToWin / 2;
  const pica = config.picaPica ?? null;

  function Choice<T>({ value: value, selected: selected, text: text, sendAction: sendAction }: { value: T; selected: T; text: string; sendAction: Partial<TableOptions> }) {
    return (
      <button
        type="button"
        className="option"
        aria-pressed={value === selected}
        disabled={!editable}
        onClick={() => change(sendAction)}
      >
        {text}
      </button>
    );
  }

  return (
    <section className="panel settings" aria-label="Configuración de la mesa">
      <h2 className="subtitle">Cómo se juega</h2>
      <p className="note">Cualquiera de la mesa la puede cambiar mientras se suma la gente.</p>
      {lastChange && (
        <p className="last-change" role="status">
          {lastChange.name} puso: {lastChange.text}
        </p>
      )}

      <fieldset className="options options-3">
        <legend>Se juega a</legend>
        {([30, 24, 18] as const).map((p) => (
          <Choice key={p} value={p} selected={config.pointsToWin} text={`${p / 2} y ${p / 2}`} sendAction={{ pointsToWin: p }} />
        ))}
        <p className="note options-note">Malas y buenas.</p>
      </fieldset>

      <fieldset className="options">
        <legend>Mazo</legend>
        <Choice value={true} selected={config.noSotas === true} text="Sin sotas" sendAction={{ noSotas: true }} />
        <Choice value={false} selected={config.noSotas === true} text="Con sotas" sendAction={{ noSotas: false }} />
      </fieldset>

      <fieldset className="options">
        <legend>Flor</legend>
        <Choice value={false} selected={config.flor === true} text="Sin flor" sendAction={{ flor: false }} />
        <Choice value={true} selected={config.flor === true} text="Con flor" sendAction={{ flor: true }} />
      </fieldset>

      <fieldset className="options">
        <legend>Modo de juego</legend>
        <Choice value="voice" selected={config.callMode ?? 'voice'} text="Puntos declarados" sendAction={{ callMode: 'voice' }} />
        <Choice value="buttons" selected={config.callMode ?? 'voice'} text="Canto declarado" sendAction={{ callMode: 'buttons' }} />
        <p className="note options-note">
          {config.callMode === 'buttons'
            ? 'Cada canto se toca en el celular y los puntos se calculan solos. Sirve para jugar a distancia.'
            : 'Se canta en voz alta, como con cartas. Al cerrar cada mano se anotan los puntos.'}
        </p>
      </fieldset>

      {seated === 6 && (
        <fieldset className="options">
          <legend>Pica-pica</legend>
          <Choice
            value={true}
            selected={pica !== null}
            text="Con pica-pica"
            sendAction={{ picaPica: pica ?? { from: Math.min(5, half), to: half + Math.min(5, half) } }}
          />
          <Choice value={false} selected={pica !== null} text="Solo redondo" sendAction={{ picaPica: null }} />
          {pica && (
            <div className="pica-range">
              <label>
                Desde las
                <select
                  value={pica.from}
                  disabled={!editable}
                  onChange={(e) => change({ picaPica: { ...pica, from: Number(e.target.value) } })}
                >
                  {Array.from({ length: half + 1 }, (_, i) => (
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
                  value={pica.to - half}
                  disabled={!editable}
                  onChange={(e) => change({ picaPica: { ...pica, to: half + Number(e.target.value) } })}
                >
                  {Array.from({ length: half }, (_, i) => (
                    <option key={i + 1} value={i + 1}>
                      {i + 1}
                    </option>
                  ))}
                </select>
                buenas
              </label>
              <p className="note">Se alterna una mano redonda y una de pica-pica: cada uno juega contra el de enfrente.</p>
            </div>
          )}
        </fieldset>
      )}
    </section>
  );
}
