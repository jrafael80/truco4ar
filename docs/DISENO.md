# Truco: diseño del juego

## Visión

Truco argentino para jugar **en persona, con los celulares como mano de cartas**. Cada jugador ve solo sus cartas en su teléfono; la mesa (cartas jugadas, cantos, puntaje) se ve en todos los celulares y, opcionalmente, en una pantalla compartida (TV, tablet, compu).

- Sin cuentas ni instalación: se entra con un **link o un QR**.
- Pensado para el celu en vertical, con botones grandes.
- También se puede jugar a distancia: nada depende de estar en la misma red.

Idea tomada de un intento anterior (truco4ar); este proyecto empieza de cero.

## Cómo se juega una partida (flujo)

1. **Crear mesa.** Alguien toca "Crear mesa", pone su nombre y elige: cantidad de jugadores (2 o 4), puntos (15 o 30) y si se juega con flor (más adelante).
2. **Invitar.** La app muestra un **código corto** (ej. `KQ7P`) y un **QR** con el link. Los demás lo escanean, ponen su nombre y se sientan.
3. **Equipos.** Con 4 jugadores, los asientos alternan equipos (asientos 1 y 3 contra 2 y 4), como en la mesa real: compañeros enfrentados.
4. **Empezar.** Cuando están todos, quien creó la mesa toca "Empezar". Se reparte solo.
5. **Jugar.** En su turno, cada uno toca una carta para tirarla o un canto (Truco, Envido, Me voy al mazo). Los cantos aparecen en todos los celus y el equipo rival responde (Quiero / No quiero / subir).
6. **Fin de mano.** Se muestra quién ganó la mano, el envido y los puntos. Se pasa a la siguiente mano.
7. **Fin de partida.** Gana el primer equipo en llegar a 15 o 30.

Si alguien se desconecta (se le apaga la pantalla, pierde señal) vuelve a entrar con el mismo link y recupera su lugar y su mano.

## Pantallas

| Pantalla | Qué muestra |
|---|---|
| Inicio | Crear mesa / Unirse con código |
| Sala de espera | Código, QR, jugadores sentados por equipo, botón Empezar |
| Mesa (jugador) | Mis 3 cartas abajo, cartas jugadas en el centro, de quién es el turno, cantos pendientes, botones de acción, puntaje |
| Mesa (pantalla compartida) | Igual pero sin mano propia y en grande. Más adelante. |
| Fin de partida | Resultado y "Jugar otra" |

## Reglas que implementamos

Ver [REGLAS.md](REGLAS.md). Resumen de alcance:

- **Fase 1 (primera versión jugable):** 2 y 4 jugadores, a 15 o 30 puntos, truco/retruco/vale cuatro, envido/real envido/falta envido, irse al mazo, pardas.
- **Fase 2:** flor (opcional por mesa), pantalla compartida, sonidos y animaciones.
- **Fase 3:** 6 jugadores, variantes regionales, contar puntos por voz.

## Arquitectura

```
packages/
  engine/   Reglas puras en TypeScript. Sin red ni interfaz. Estado + acción → nuevo estado.
  server/   Servidor Colyseus: salas, jugadores, reconexión. Usa engine y manda a cada uno su vista.
  web/      App web (React + Vite) para el celular. Se conecta al servidor por WebSocket.
```

### Principios

1. **El servidor es la autoridad.** Los celulares mandan intenciones ("quiero tirar el 7 de espadas"); el motor valida y decide. Nadie puede hacer trampa desde el cliente.
2. **Información oculta.** Nadie recibe las cartas de otro. El servidor arma una **vista por jugador** con solo lo que ese jugador puede ver.
3. **Motor puro y testeado.** Toda regla vive en `engine`, con tests. El servidor y la web no deciden reglas.
4. **Reproducible.** El mazo se mezcla con una semilla: una partida se puede repetir para encontrar errores.

### Motor (engine)

- `crearPartida(config, jugadores, semilla)` → estado inicial con la primera mano repartida.
- `aplicar(estado, accion)` → nuevo estado, o un error si la acción no vale.
- `vistaDe(estado, jugador)` → lo que ese jugador puede ver.
- `accionesPosibles(estado, jugador)` → qué botones mostrarle.

Acciones:

| Acción | Quién |
|---|---|
| `jugarCarta` | Jugador en turno |
| `cantarTruco` (truco → retruco → vale cuatro) | Jugador en turno cuyo equipo puede cantar |
| `cantarEnvido` (envido, real envido, falta envido) | En la primera baza, antes de tirar su carta |
| `responder` (quiero / no quiero) | Equipo que recibe el canto |
| `irseAlMazo` | Jugador en turno |
| `siguienteMano` | Cualquiera, cuando terminó la mano |

### Servidor (Colyseus)

- Una sala por mesa, identificada por el código corto.
- El estado del juego vive en el servidor; a cada cliente se le manda **su vista** por mensaje (no se usa la sincronización automática de estado de Colyseus, porque esa manda lo mismo a todos).
- Reconexión: si un jugador se cae, se le guarda el lugar un rato.

### Web

- React + Vite. PWA más adelante (instalable en la pantalla de inicio).
- El link de la mesa lleva el código: `/?mesa=KQ7P`.

## Despliegue

Corre como un servicio más en el servidor (Docker rootless, detrás del proxy Nginx con HTTPS). Mientras se desarrolla, se levanta localmente para probar.
