import type { Room } from '@colyseus/sdk';
import type { InfoMesa } from '@truco/engine';
import { useEffect, useRef, useState } from 'react';
import { mensajeDeError, olvidar, reconectar, unirseComoPantalla } from './conexion.ts';
import { Espera } from './Espera.tsx';
import { Inicio } from './Inicio.tsx';
import { Mesa } from './Mesa.tsx';
import { Tablero } from './Tablero.tsx';

const parametros = new URLSearchParams(location.search);
const codigoDelLink = parametros.get('mesa')?.toUpperCase() ?? '';
const pantallaDelLink = parametros.get('pantalla') === '1';

export function App() {
  const [room, setRoom] = useState<Room | null>(null);
  const [info, setInfo] = useState<InfoMesa | null>(null);
  const [aviso, setAviso] = useState('');
  const [conectado, setConectado] = useState(true);
  const [cargando, setCargando] = useState(true);
  const temporizador = useRef<number>(undefined);

  // Al cargar: volver a la mesa si esta pestaña ya estaba en una.
  const yaIntentado = useRef(false);
  useEffect(() => {
    if (yaIntentado.current) return; // StrictMode corre los efectos dos veces en desarrollo
    yaIntentado.current = true;
    (async () => {
      let r = await reconectar();
      // Link de pantalla compartida: entra directo, sin pedir nombre.
      if (!r && pantallaDelLink && codigoDelLink) {
        r = await unirseComoPantalla(codigoDelLink).catch((e) => {
          mostrarAviso(mensajeDeError(e));
          return null;
        });
      }
      if (r) conectar(r);
      setCargando(false);
    })();
  }, []);

  function mostrarAviso(texto: string) {
    setAviso(texto);
    clearTimeout(temporizador.current);
    temporizador.current = window.setTimeout(() => setAviso(''), 3500);
  }

  function conectar(r: Room) {
    setRoom(r);
    r.onMessage('mesa', (m: InfoMesa) => setInfo(m));
    r.onMessage('error', (m: string) => mostrarAviso(m));
    r.onDrop(() => setConectado(false));
    r.onReconnect(() => setConectado(true));
    r.onLeave(() => {
      setRoom(null);
      setInfo(null);
      olvidar();
    });
    const esPantalla = new URLSearchParams(location.search).get('pantalla') === '1';
    history.replaceState(null, '', `?mesa=${r.roomId}${esPantalla ? '&pantalla=1' : ''}`);
  }

  function salir() {
    room?.leave();
    olvidar();
    history.replaceState(null, '', location.pathname);
  }

  let pantalla;
  if (cargando) pantalla = <main className="cargando">Cargando…</main>;
  else if (!room) pantalla = <Inicio codigoInicial={codigoDelLink} alEntrar={conectar} />;
  else if (!info) pantalla = <main className="cargando">Sentándote en la mesa…</main>;
  else if (info.soyPantalla) pantalla = <Tablero info={info} />;
  else if (!info.vista) pantalla = <Espera info={info} room={room} salir={salir} />;
  else pantalla = <Mesa info={info} room={room} />;

  return (
    <>
      {pantalla}
      {!conectado && <div className="banda-aviso">Sin conexión. Reconectando…</div>}
      {aviso && (
        <div className="banda-aviso banda-error" role="alert">
          {aviso}
        </div>
      )}
    </>
  );
}
