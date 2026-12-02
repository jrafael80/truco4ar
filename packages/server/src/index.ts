import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Server } from '@colyseus/core';
import { WebSocketTransport } from '@colyseus/ws-transport';
import express from 'express';
import { TableRoom } from './tableRoom.ts';

const LISTEN_PORT = Number(process.env.PORT ?? 2567);
const HOST = process.env.HOST ?? '0.0.0.0';
const WEB_DIST = fileURLToPath(new URL('../../web/dist', import.meta.url));

const server = new Server({
  transport: new WebSocketTransport(),
  greet: false,
  express: (app) => {
    app.get('/health', (_req, res) => {
      res.json({ ok: true });
    });
    // The built web app (npm run build). In development Vite serves it.
    if (existsSync(WEB_DIST)) app.use(express.static(WEB_DIST));
  },
});

server.define('table', TableRoom);
await server.listen(LISTEN_PORT, HOST);
console.log(`Truco escuchando en http://${HOST}:${LISTEN_PORT}${existsSync(WEB_DIST) ? '' : ' (sin web compilada)'}`);
