import { useState } from 'react';
import type { Room } from '@colyseus/sdk';
import { crearMesa, mensajeDeError, nombreGuardado, unirse, unirseComoPantalla } from './conexion.ts';
import { IconoPalo } from './Carta.tsx';

export function Inicio({ codigoInicial, alEntrar }: { codigoInicial: string; alEntrar: (r: Room) => void }) {
  const [nombre, setNombre] = useState(nombreGuardado());
  const [codigo, setCodigo] = useState(codigoInicial);
  const [jugadores, setJugadores] = useState<2 | 4 | 6>(2);
  const [puntos, setPuntos] = useState<18 | 24 | 30>(30);
  const [sinSotas, setSinSotas] = useState(false);
  const [flor, setFlor] = useState(false);
  const [pica, setPica] = useState(true);
  const [picaDesde, setPicaDesde] = useState(5);
  const [picaHasta, setPicaHasta] = useState(5);
  const mitad = puntos / 2;
  const [cantos, setCantos] = useState<'voz' | 'sistema'>('voz');
  const [modo, setModo] = useState<'unirse' | 'crear'>(codigoInicial ? 'unirse' : 'crear');
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);

  async function comoPantalla() {
    if (codigo.trim().length < 4) return setError('Poné el código de la mesa que querés mostrar');
    setError('');
    setOcupado(true);
    try {
      history.replaceState(null, '', `?mesa=${codigo.trim().toUpperCase()}&pantalla=1`);
      alEntrar(await unirseComoPantalla(codigo));
    } catch (err) {
      setError(mensajeDeError(err));
      setOcupado(false);
    }
  }

  async function entrar(e: React.FormEvent) {
    e.preventDefault();
    if (!nombre.trim()) return setError('Poné tu nombre para sentarte');
    if (modo === 'unirse' && codigo.trim().length < 4) return setError('El código tiene 4 letras');
    setError('');
    setOcupado(true);
    try {
      const room =
        modo === 'crear' ? await crearMesa(nombre.trim(), {
              jugadores,
              puntos,
              cantos,
              sinSotas,
              flor,
              picaPica: jugadores === 6 && pica ? { desde: Math.min(picaDesde, mitad), hasta: mitad + Math.min(picaHasta, mitad) } : null,
            }) : await unirse(codigo, nombre.trim());
      alEntrar(room);
    } catch (err) {
      setError(mensajeDeError(err));
      setOcupado(false);
    }
  }

  return (
    <main className="inicio">
      <header className="inicio-cabeza">
        <div className="inicio-palos">
          <IconoPalo palo="espada" tam={34} />
          <IconoPalo palo="basto" tam={34} />
          <IconoPalo palo="oro" tam={34} />
          <IconoPalo palo="copa" tam={34} />
        </div>
        <h1 className="titulo-cartel">Truco</h1>
        <p className="inicio-bajada">Cada celular es tu mano. La mesa la arman entre todos.</p>
      </header>

      <form className="panel" onSubmit={entrar}>
        <label className="campo">
          <span>Tu nombre</span>
          <input
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            maxLength={20}
            autoComplete="nickname"
            placeholder="Como te dicen en la mesa"
          />
        </label>

        <div className="pestanas" role="tablist">
          <button type="button" role="tab" aria-selected={modo === 'crear'} onClick={() => setModo('crear')}>
            Crear mesa
          </button>
          <button type="button" role="tab" aria-selected={modo === 'unirse'} onClick={() => setModo('unirse')}>
            Tengo un código
          </button>
        </div>

        {modo === 'crear' ? (
          <>
            <fieldset className="opciones opciones-3">
              <legend>Jugadores</legend>
              <Opcion valor={2} actual={jugadores} cambiar={setJugadores} texto="2, mano a mano" />
              <Opcion valor={4} actual={jugadores} cambiar={setJugadores} texto="4, en parejas" />
              <Opcion valor={6} actual={jugadores} cambiar={setJugadores} texto="6, tres contra tres" />
            </fieldset>
            <fieldset className="opciones opciones-3">
              <legend>Se juega a</legend>
              <Opcion valor={18} actual={puntos} cambiar={setPuntos} texto="9 y 9" />
              <Opcion valor={24} actual={puntos} cambiar={setPuntos} texto="12 y 12" />
              <Opcion valor={30} actual={puntos} cambiar={setPuntos} texto="15 y 15" />
              <p className="nota opciones-nota">Malas y buenas.</p>
            </fieldset>
            <fieldset className="opciones">
              <legend>Mazo</legend>
              <button type="button" className="opcion" aria-pressed={!sinSotas} onClick={() => setSinSotas(false)}>
                Con sotas
              </button>
              <button type="button" className="opcion" aria-pressed={sinSotas} onClick={() => setSinSotas(true)}>
                Sin sotas
              </button>
            </fieldset>
            {jugadores === 6 && (
              <fieldset className="opciones">
                <legend>Pica-pica</legend>
                <button type="button" className="opcion" aria-pressed={pica} onClick={() => setPica(true)}>
                  Con pica-pica
                </button>
                <button type="button" className="opcion" aria-pressed={!pica} onClick={() => setPica(false)}>
                  Solo redondo
                </button>
                {pica && (
                  <div className="rango-pica">
                    <label>
                      Desde las
                      <select value={Math.min(picaDesde, mitad)} onChange={(e) => setPicaDesde(Number(e.target.value))}>
                        {Array.from({ length: mitad + 1 }, (_, i) => (
                          <option key={i} value={i}>{i}</option>
                        ))}
                      </select>
                      malas
                    </label>
                    <label>
                      hasta las
                      <select value={Math.min(picaHasta, mitad)} onChange={(e) => setPicaHasta(Number(e.target.value))}>
                        {Array.from({ length: mitad }, (_, i) => (
                          <option key={i + 1} value={i + 1}>{i + 1}</option>
                        ))}
                      </select>
                      buenas
                    </label>
                    <p className="nota">Se alterna una mano redonda y una de pica-pica: cada uno juega contra el de enfrente.</p>
                  </div>
                )}
              </fieldset>
            )}
            <fieldset className="opciones">
              <legend>Flor</legend>
              <button type="button" className="opcion" aria-pressed={!flor} onClick={() => setFlor(false)}>
                Sin flor
              </button>
              <button type="button" className="opcion" aria-pressed={flor} onClick={() => setFlor(true)}>
                Con flor
              </button>
            </fieldset>
            <fieldset className="opciones">
              <legend>Modo de juego</legend>
              <button type="button" className="opcion" aria-pressed={cantos === 'voz'} onClick={() => setCantos('voz')}>
                Puntos declarados
              </button>
              <button type="button" className="opcion" aria-pressed={cantos === 'sistema'} onClick={() => setCantos('sistema')}>
                Canto declarado
              </button>
              <p className="nota opciones-nota">
                {cantos === 'voz'
                  ? 'Se canta en voz alta, como con cartas. Al cerrar cada mano se anotan los puntos.'
                  : 'Cada canto se toca en el celular y los puntos se calculan solos. Sirve para jugar a distancia.'}
              </p>
            </fieldset>
          </>
        ) : (
          <label className="campo">
            <span>Código de la mesa</span>
            <input
              className="input-codigo"
              value={codigo}
              onChange={(e) => setCodigo(e.target.value.toUpperCase())}
              maxLength={4}
              autoCapitalize="characters"
              autoComplete="off"
              placeholder="KQ7P"
            />
          </label>
        )}

        {error && <p className="aviso-error" role="alert">{error}</p>}

        <button className="boton boton-principal" disabled={ocupado}>
          {ocupado ? 'Entrando…' : modo === 'crear' ? 'Crear mesa' : 'Sentarme'}
        </button>
        {modo === 'unirse' && (
          <button type="button" className="boton-texto" onClick={comoPantalla} disabled={ocupado}>
            Usar este dispositivo como mesa (tele, tablet)
          </button>
        )}
      </form>
    </main>
  );
}

function Opcion<T extends number>({
  valor,
  actual,
  cambiar,
  texto,
}: {
  valor: T;
  actual: T;
  cambiar: (v: T) => void;
  texto: string;
}) {
  return (
    <button type="button" className="opcion" aria-pressed={actual === valor} onClick={() => cambiar(valor)}>
      {texto}
    </button>
  );
}
