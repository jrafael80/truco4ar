import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Server } from '@colyseus/core';
import { WebSocketTransport } from '@colyseus/ws-transport';
import express from 'express';
import { MesaRoom } from './mesa.ts';

const PUERTO = Number(process.env.PORT ?? 2567);
const HOST = process.env.HOST ?? '0.0.0.0';
const WEB = fileURLToPath(new URL('../../web/dist', import.meta.url));

const server = new Server({
  transport: new WebSocketTransport(),
  greet: false,
  express: (app) => {
    app.get('/salud', (_req, res) => {
      res.json({ ok: true });
    });
    // La web compilada (npm run build). En desarrollo la sirve Vite.
    if (existsSync(WEB)) app.use(express.static(WEB));
  },
});

server.define('mesa', MesaRoom);
await server.listen(PUERTO, HOST);
console.log(`Truco escuchando en http://${HOST}:${PUERTO}${existsSync(WEB) ? '' : ' (sin web compilada)'}`);
