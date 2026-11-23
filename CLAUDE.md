# Truco: cómo trabajar en este repo

Truco argentino multijugador para celulares. Diseño en `docs/DISENO.md`, reglas en `docs/REGLAS.md`, avance en `docs/PROGRESO.md`.

El usuario sigue el proyecto desde el celular y quiere poca supervisión: avanzar solo, en pasos chicos y visibles.

## Ciclo de cada iteración

1. **Elegir el próximo paso** de `docs/PROGRESO.md` (el primero sin hacer). Que sea chico: algo que se pueda probar en minutos.
2. **Implementar.** Reglas nuevas o cambiadas: primero el test en `packages/engine`, después el código, y actualizar `docs/REGLAS.md`.
3. **Verificar todo** con `npm run verificar` (tests del motor, tipos, build, y prueba en navegador con capturas en celular). Mirar las capturas de `e2e/capturas/` antes de dar algo por bueno.
4. **Commit** con mensaje en español que explique qué y por qué.
5. **Actualizar `docs/PROGRESO.md`**: tildar lo hecho, anotar lo aprendido o pendiente.
6. **Dejar corriendo** la versión nueva (`npm run servir`) para que el usuario la pruebe.
7. **Reportar** en 2-4 líneas: qué cambió, cómo probarlo, qué sigue.

Si algo falla, se dice tal cual, con el error.

## Qué decido solo y qué consulto

- **Solo:** todo lo técnico (estructura, librerías, nombres, refactors, tests), detalles visuales dentro de la dirección elegida, y variantes de reglas ya documentadas en `docs/REGLAS.md`.
- **Consultar:** reglas que no estén en `docs/REGLAS.md` o que cambien cómo se juega, cambios grandes de alcance, y cualquier cosa fuera del repo (publicar en GitHub, tocar el servidor o el repo `~/server`, borrar datos).

## Diseño visual

- Usar la skill `frontend-design` antes de crear o cambiar pantallas. `theme-factory` sirve de referencia de paletas.
- Los colores, tipografías y espaciados viven como variables CSS en `packages/web/src/tema.css`. No poner colores sueltos en los componentes.
- Primero el celular en vertical (390×844). Botones de al menos 44 px. Contraste accesible.
- Revisar cada cambio visual con capturas (skill `webapp-testing` o `npm run verificar`).

## Estructura

```
packages/engine   Reglas puras. Estado + acción → estado. Todo testeado (vitest).
packages/server   Colyseus: una sala por mesa; manda a cada jugador su vista. Sirve la web compilada.
packages/web      React + Vite. Se conecta por WebSocket.
e2e/              Pruebas en navegador (Playwright) y capturas.
```

Principios: el servidor es la autoridad; nadie recibe cartas ajenas; el motor no sabe de red ni de interfaz.

## Comandos

```bash
npm test            # tests del motor
npm run typecheck   # tipos de los tres paquetes
npm run verificar   # todo lo anterior + build + prueba en navegador con capturas
npm run servir      # compila la web y levanta el servidor en el puerto 2567
```
