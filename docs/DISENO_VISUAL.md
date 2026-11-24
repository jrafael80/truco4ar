# Dirección visual

## El tema

Truco entre amigos, en una mesa, con el celular como mano. Quien lo usa: amigos y familia en Argentina, de 18 a 60 y pico, en una casa o en un bar. La tarea principal de cada pantalla: **ver mi mano y saber qué me toca hacer**, de un vistazo y con una mano.

## De dónde salen las decisiones

De la **baraja española** (la clásica de imprenta) y de la **mesa de paño**:

- Los cuatro colores de los palos de la baraja: copas rojas, oros amarillos, espadas azules, bastos verdes.
- El naipe blanco con número grande en la esquina.
- El dorso a rayas rojas.
- La mesa verde de paño.
- Los carteles de bar y club de barrio, con letras gruesas, para los cantos.

## Tokens

### Color

| Nombre | Hex | Uso |
|---|---|---|
| Paño | `#1E5A43` | Fondo de la mesa |
| Paño hondo | `#143F2F` | Barras, fondos de botones secundarios |
| Naipe | `#FBF8F1` | Cara de las cartas, texto sobre el paño |
| Tinta | `#221C18` | Texto sobre naipe |
| Copa | `#C8312B` | Palo de copas, cantos de truco, dorso |
| Oro | `#E2A91B` | Palo de oros, acción principal, turno |
| Espada | `#2B5DA8` | Palo de espadas |
| Basto | `#3F7D3A` | Palo de bastos |

### Tipografía

- **Alfa Slab One** para lo que se canta y los números de las cartas: letras de cartel, gruesas y legibles a distancia.
- **Atkinson Hyperlegible** para todo lo demás: diseñada para leerse fácil, ideal para una pantalla chica en un bar con poca luz.

### Layout (celular vertical)

```
┌──────────────────────────────┐
│ Nosotros 4      Ellos 7  /30 │  puntaje
│ [Beto ▮▮▮]       [Carla ▮▮] │  rivales y compañero, cartas que les quedan
│                              │
│   1ª       2ª       3ª       │  bazas en orden (sí es una secuencia)
│  [7♣]     [..]               │
│  [3♠]                        │
│        ¡TRUCO!  (sello)      │  el canto aparece grande sobre la mesa
│                              │
│      [ 1 ]  [ 7 ]  [ 4 ]     │  mi mano, grande, se toca para tirar
│ [Truco] [Envido]  [Al mazo]  │  acciones
└──────────────────────────────┘
```

Alineación: centrada en la mesa (es una mesa), a la izquierda en listas y textos.

## Principios

1. **Lo memorable son los cantos.** Cuando alguien canta, aparece un sello grande en letras de cartel sobre la mesa, en todos los celulares. Todo lo demás es tranquilo.
2. **Mi mano es lo más grande de la pantalla.** Las cartas se tocan con el pulgar.
3. **Solo se muestran los botones que se pueden usar ahora.** Si no es tu turno, se dice quién juega.
4. **Nada de decoración que no informe.** Sin etiquetas en mayúsculas ni separadores con puntos.

## Revisión contra lo genérico

- El fondo verde de paño podría leerse como un cliché de juego de cartas, pero sale del tema y es lo que ven en la mesa real. Se mantiene, con un tono de paño gastado y no de casino.
- Se descartó un fondo crema con tipografía con serifa (lo típico generado). El blanco de naipe queda solo para las cartas.
- Los colores de acento no se eligieron por gusto: son los de los palos.
