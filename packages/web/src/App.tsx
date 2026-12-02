import type { Room } from '@colyseus/sdk';
import type { TableInfo } from '@truco/engine';
import { useEffect, useRef, useState } from 'react';
import { errorMessage, forget, reconnectSaved, joinAsScreenDevice } from './connection.ts';
import { Lobby } from './screens/Lobby.tsx';
import { Home } from './screens/Home.tsx';
import { Table } from './screens/Table.tsx';
import { Board } from './screens/Board.tsx';

const params = new URLSearchParams(location.search);
const linkCode = params.get('table')?.toUpperCase() ?? '';
const linkScreen = params.get('screen') === '1';

export function App() {
  const [room, setRoom] = useState<Room | null>(null);
  const [info, setInfo] = useState<TableInfo | null>(null);
  const [notice, setNotice] = useState('');
  const [connected, setConnected] = useState(true);
  const [loading, setLoading] = useState(true);
  const timer = useRef<number>(undefined);

  // Al cargar: volver a la mesa si esta pestaña ya estaba en una.
  const attempted = useRef(false);
  useEffect(() => {
    if (attempted.current) return; // StrictMode corre los efectos dos veces en desarrollo
    attempted.current = true;
    (async () => {
      let r = await reconnectSaved();
      // Link de pantalla compartida: entra directo, sin pedir nombre.
      if (!r && linkScreen && linkCode) {
        r = await joinAsScreenDevice(linkCode).catch((e) => {
          showNotice(errorMessage(e));
          return null;
        });
      }
      if (r) connectRoom(r);
      setLoading(false);
    })();
  }, []);

  function showNotice(text: string) {
    setNotice(text);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setNotice(''), 3500);
  }

  function connectRoom(r: Room) {
    setRoom(r);
    r.onMessage('table', (m: TableInfo) => setInfo(m));
    r.onMessage('error', (m: string) => showNotice(m));
    r.onDrop(() => setConnected(false));
    r.onReconnect(() => setConnected(true));
    r.onLeave(() => {
      setRoom(null);
      setInfo(null);
      forget();
    });
    const isScreen = new URLSearchParams(location.search).get('screen') === '1';
    history.replaceState(null, '', `?table=${r.roomId}${isScreen ? '&screen=1' : ''}`);
  }

  function leave() {
    room?.leave();
    forget();
    history.replaceState(null, '', location.pathname);
  }

  let screen;
  if (loading) screen = <main className="loading">Cargando…</main>;
  else if (!room) screen = <Home initialCode={linkCode} onEnter={connectRoom} />;
  else if (!info) screen = <main className="loading">Sentándote en la mesa…</main>;
  else if (info.isScreen) screen = <Board info={info} />;
  else if (!info.view) screen = <Lobby info={info} room={room} leave={leave} />;
  else screen = <Table info={info} room={room} />;

  return (
    <>
      {screen}
      {!connected && <div className="banner">Sin conexión. Reconectando…</div>}
      {notice && (
        <div className="banner banner-error" role="alert">
          {notice}
        </div>
      )}
    </>
  );
}
