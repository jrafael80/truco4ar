# Progreso

Bitácora del proyecto. Lo de arriba es lo que viene; lo tildado ya está hecho.

## Fase 1: primera versión jugable

- [x] Diseño del juego y reglas documentadas
- [x] Motor de reglas: cartas, bazas, truco, envido, mazo, fin de partida (50 tests)
- [x] Herramientas: skills de diseño y de pruebas, Playwright con Chromium, forma de trabajo en `CLAUDE.md`
- [x] Servidor Colyseus: crear mesa con código corto, sentarse, empezar, acciones, reconexión
- [x] Web: inicio, sala de espera con QR, mesa de juego
- [x] Prueba en navegador: dos jugadores juegan una mano completa (más recarga y código inexistente)
- [x] Dirección visual propia, primera versión (`docs/DISENO_VISUAL.md`)
- [x] Levantarlo local para probar desde el celular (Tailscale, puerto 8443)
- [ ] Cuatro jugadores probados de punta a punta
- [ ] Prueba en navegador de envido y de una partida entera hasta 15
- [ ] Ajustes del primer uso real en el celular
- [ ] Dibujo del basto más reconocible

## Fase 2

- [x] Dos modos de mesa: **puntos declarados** (por defecto: se canta en voz alta y se anotan los puntos al cerrar la mano, con los tantos a la vista) y **canto declarado** (botones, puntos automáticos, sirve a distancia)
- [ ] Cantos por reconocimiento de voz (descartado por ahora: se eligió anotar a mano, más natural y confiable)

- [x] Flor (opcional por mesa)
- [x] Pantalla compartida para TV (link `?mesa=CODIGO&pantalla=1`; con pantalla conectada, el celu muestra solo la mano)
- [ ] Animaciones y sonidos
- [ ] PWA instalable
- [x] Desplegar en el servidor: Docker rootless de svc, público en https://zara.tail8f32cc.ts.net/truco/ (ver ~/server/services/truco)

## Fase 3 (primer entregable de ajustes)

- [x] Partida en malas y buenas: 9 y 9, 12 y 12, 15 y 15
- [x] Opción sin sotas (36 cartas)
- [x] Mesa redonda: orden de juego, quién reparte, quién es mano, turno; elegir silla en la espera
- [x] Mesa de 6, tres contra tres
- [x] Pica-pica con rango configurable (desde X malas hasta Y buenas)
- [x] Mesa de 6 sillas: juegan los sentados (2, 4 o 6), el resto mira; configuración en la sala de espera
- [ ] Definir la falta envido y otros detalles del pica-pica

## Notas

- 2026-11-24: en lugar de reconocer la voz de cada jugador (complejo y poco confiable en una mesa con ruido) se eligió el modo a viva voz con anotador al final de la mano, idea del usuario.

- 2026-11-23: se decidió empezar de cero en lugar de seguir truco4ar; de ahí se tomó la visión. Se corrigieron dos reglas que estaban mal allá (empate de envido y falta envido).
