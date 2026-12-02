import { useState } from 'react';
import type { Room } from '@colyseus/sdk';
import { createTable, errorMessage, savedName, joinTable, joinAsScreenDevice } from '../connection.ts';
import { SuitIcon } from '../components/Card.tsx';

export function Home({ initialCode: initialCode, onEnter: onEnter }: { initialCode: string; onEnter: (r: Room) => void }) {
  const [name, setName] = useState(savedName());
  const [code, setCode] = useState(initialCode);
  const [mode, setMode] = useState<'join' | 'create'>(initialCode ? 'join' : 'create');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function joinAsScreen() {
    if (code.trim().length < 4) return setError('Poné el código de la mesa que querés mostrar');
    setError('');
    setBusy(true);
    try {
      history.replaceState(null, '', `?table=${code.trim().toUpperCase()}&screen=1`);
      onEnter(await joinAsScreenDevice(code));
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  async function enter(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return setError('Poné tu nombre para sentarte');
    if (mode === 'join' && code.trim().length < 4) return setError('El código tiene 4 letras');
    setError('');
    setBusy(true);
    try {
      const room = mode === 'create' ? await createTable(name.trim()) : await joinTable(code, name.trim());
      onEnter(room);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <main className="home">
      <header className="home-header">
        <div className="home-suits">
          <SuitIcon suit="swords" size={34} />
          <SuitIcon suit="clubs" size={34} />
          <SuitIcon suit="coins" size={34} />
          <SuitIcon suit="cups" size={34} />
        </div>
        <h1 className="poster-title">Truco</h1>
        <p className="home-tagline">Cada celular es tu mano. La mesa la arman entre todos.</p>
      </header>

      <form className="panel" onSubmit={enter}>
        <label className="field">
          <span>Tu nombre</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={20}
            autoComplete="nickname"
            placeholder="Como te dicen en la mesa"
          />
        </label>

        <div className="tabs" role="tablist">
          <button type="button" role="tab" aria-selected={mode === 'create'} onClick={() => setMode('create')}>
            Crear mesa
          </button>
          <button type="button" role="tab" aria-selected={mode === 'join'} onClick={() => setMode('join')}>
            Tengo un código
          </button>
        </div>

        {mode === 'create' ? (
          <p className="note">Creás la mesa y la configuran entre todos en la sala, mientras se suma la gente.</p>
        ) : (
          <label className="field">
            <span>Código de la mesa</span>
            <input
              className="code-input"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              maxLength={4}
              autoCapitalize="characters"
              autoComplete="off"
              placeholder="KQ7P"
            />
          </label>
        )}

        {error && <p className="error-notice" role="alert">{error}</p>}

        <button className="button button-primary" disabled={busy}>
          {busy ? 'Entrando…' : mode === 'create' ? 'Crear mesa' : 'Sentarme'}
        </button>
        {mode === 'join' && (
          <button type="button" className="button-link" onClick={joinAsScreen} disabled={busy}>
            Usar este dispositivo como mesa (tele, tablet)
          </button>
        )}
      </form>
    </main>
  );
}
