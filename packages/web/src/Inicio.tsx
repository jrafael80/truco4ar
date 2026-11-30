import { useState } from 'react';
import type { Room } from '@colyseus/sdk';
import { crearMesa, mensajeDeError, nombreGuardado, unirse, unirseComoPantalla } from './conexion.ts';
import { IconoPalo } from './Carta.tsx';

export function Inicio({ codigoInicial, alEntrar }: { codigoInicial: string; alEntrar: (r: Room) => void }) {
  const [nombre, setNombre] = useState(nombreGuardado());
  const [codigo, setCodigo] = useState(codigoInicial);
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
      const room = modo === 'crear' ? await crearMesa(nombre.trim()) : await unirse(codigo, nombre.trim());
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
          <p className="nota">Creás la mesa y la configuran entre todos en la sala, mientras se suma la gente.</p>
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
