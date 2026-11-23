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
npm test          # tests del motor
npm run dev       # servidor + web en modo desarrollo
```
