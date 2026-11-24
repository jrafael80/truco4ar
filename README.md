# Truco

Truco argentino en el navegador: cada celular es la mano de un jugador y la mesa se sincroniza en tiempo real.

- [Diseño del juego](docs/DISENO.md)
- [Reglas que implementa el motor](docs/REGLAS.md)

## Estructura (monorepo)

```
packages/engine   Reglas puras (TypeScript + tests)
packages/server   Servidor de salas en tiempo real (Colyseus)
packages/web      App web para el celular (React + Vite)
```

## Desarrollo

```bash
npm install
npx playwright install chromium   # una vez, para las pruebas en navegador
npm test          # tests del motor
npm run verificar # tests, tipos, build y pruebas en navegador (capturas en e2e/capturas)
npm run dev       # servidor + web en modo desarrollo
```

## Probarlo desde el celular

```bash
npm run servir                                          # compila la web y levanta todo en el puerto 2567
tailscale serve --bg --https=8443 http://localhost:2567 # lo publica en tu red de Tailscale
```

Después, con Tailscale prendido en el celular: `https://<nombre-del-equipo>.<tu-tailnet>.ts.net:8443`.
Para dejar de publicarlo: `tailscale serve --https=8443 off`.
