# DECKS · Controladoras: estado de las funciones

Los mapas viven en `controladoras.js`. «Probado» aquí significa con una controladora **simulada**; falta la prueba con el equipo real (🎛 → 🧭 Prueba guiada).

## DDJ-FLX4: funciones con SHIFT

Fuente de las funciones: diagrama oficial de Pioneer para rekordbox (Ver. 1.0). Fuente de los mensajes MIDI: mapa de la comunidad de Mixxx.

| Control | Normal | Con SHIFT en rekordbox | En DECKS |
|---|---|---|---|
| PLAY/PAUSE | Tocar / pausa | (nada) | Igual en la controladora. El botón en pantalla vuelve al cue |
| CUE | Marcar / volver al cue | Ir al inicio del tema | Funciona (antes volvía al cue) |
| SHIFT | Modificador | — | Funciona |
| Jog | Scratch / empujar | Búsqueda | Funciona |
| IN / OUT | Loop in / out; con loop, ajustar | (nada) | Igual |
| 4 BEAT/EXIT | Loop de 4 / salir | Active Loop sí / no | Funciona (nuevo). Sin loops en memoria, repite el último loop |
| CUE/LOOP CALL ◀ | Cue anterior / loop ÷2 | Borrar cue o loop | Funciona |
| CUE/LOOP CALL ▶ | Cue siguiente / loop ×2 | Guardar cue o loop | Funciona |
| BEAT SYNC | Sincronizar | Rango de tempo | Funciona: ±6, ±10, ±16 y WIDE (nuevo) |
| BEAT SYNC mantenido | Definir deck maestro | (nada) | No existe (SYNC es de una sola vez) |
| Botón HOT CUE | Modo Hot Cue | Modo Keyboard | No existe Keyboard |
| Botón PAD FX1 | Modo Pad FX 1 | Modo Pad FX 2 | No existe Pad FX 2 |
| Botón BEAT JUMP | Modo Beat Jump | Modo Beat Loop | Funciona |
| Botón SAMPLER | Modo Sampler | Modo Key Shift | No existe Key Shift |
| Pads Hot Cue | Guardar / saltar | Borrar | Funciona |
| Pads Pad FX 1 | Efectos 1–8 | Efectos 9–16 | Distinto: repite los efectos 1–8 |
| Pads Beat Jump | Saltos de 1, 2, 4, 8 | Pads 7 y 8: rango abajo / arriba | Funciona |
| Pads Beat Loop | Loop 1/4 a 32 | (nada) | Distinto: SHIFT mueve el loop activo hacia atrás |
| Pads Sampler | Tocar | Detener / cargar muestra | A medias: detiene; no carga muestras |
| FX SELECT | Efecto siguiente | Efecto anterior | Funciona |
| BEAT ◁ / ▷ | Tiempo del efecto | BPM automático / tap | Funciona |
| BEAT FX ON/OFF | Efecto sí / no | Release FX | Distinto: solo apaga el efecto |
| BROWSE girar | Recorrer lista | Zoom de onda | Funciona |
| BROWSE apretar | Lista ↔ carpetas | Abrir carpeta | Funciona |
| LOAD 1 | Cargar en deck 1 (dos veces: instant double) | Temas relacionados | Funciona; mensaje supuesto |
| LOAD 2 | Cargar en deck 2 (dos veces: instant double) | Vista de biblioteca | Funciona; mensaje supuesto |
| 🎧 CUE de canal | Pre-escucha | Tap BPM | Funciona |
| 🎧 CUE master | Pre-escucha del master | (nada) | Mensaje supuesto |
| Fader de canal | Volumen | Fader start | Funciona (nuevo) |
| Crossfader | Mezcla | Crossfader start | Funciona (nuevo) |
| SMART CFX | Sí / no | Elegir preset | Solo si lo aprendes (la prueba guiada captura su mensaje) |
| SMART FADER | Sí / no | (nada) | Solo si lo aprendes |

### Luces

Encienden: PLAY, CUE, IN, OUT, 4 BEAT, 🎧 CUE, vúmetro, BEAT FX (parpadea) y los pads de cada modo, con su capa SHIFT. Las notas de las luces con SHIFT no tienen fuente oficial: hay que mirarlas en el equipo. SYNC queda apagado porque no es un estado permanente.

## DDJ-200

Solo mapa de la comunidad (Mixxx); el manual oficial no se pudo leer. No se ha probado con el equipo.

| Control | Normal | Con SHIFT | En DECKS |
|---|---|---|---|
| PLAY/PAUSE | Tocar / pausa | (sin documentar) | Implementado |
| CUE | Marcar / volver | Ir al inicio | Implementado |
| BEAT SYNC | Sincronizar | Rango de tempo | Implementado |
| Jog | Scratch / empujar | Búsqueda | Implementado |
| TEMPO, EQ, CFX, faders, crossfader | — | Fader start (criterio de DECKS) | Implementado |
| Pads 1–8 | Según el modo en pantalla | Borrar hot cue | Implementado |
| 🎧 CUE | Pre-escucha | Cargar el tema marcado | Implementado |
| MASTER | Audífonos master / pre-escucha | — | Implementado |
| TRANSITION FX | Rotar modo de pads (criterio de DECKS) | — | Implementado |

La DDJ-200 no tiene BROWSE, LOAD, botones de loop, de modo de pads, BEAT FX ni TRIM: las lecciones lo avisan.
