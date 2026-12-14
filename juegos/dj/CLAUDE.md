# DECKS · Escuela DJ

App de DJ de dos decks que corre en el navegador y, empaquetada con Electron, como app de Mac. Vive en `juegos/dj/` dentro del repo de Multiverso Online (el resto del repo es otro proyecto: no lo toques desde aquí). El usuario escribe en español: responde, comenta el código y escribe los textos de la interfaz en español.

## Regla número uno: proteger el audio

La edición 05k mezcló 45 minutos seguidos con una DDJ-FLX4 y se sintió muy sensible. Esa es la referencia estable.

- No cambies nada del motor de audio, la latencia, el MIDI ni el ruteo sin pedirlo expresamente.
- Si algo parece una regresión de respuesta o de audio, compara contra la 05k antes de culpar al hardware.
- No puedes oír la app ni usar la controladora. Di siempre qué verificaste y qué solo se puede probar a mano con la DDJ-FLX4.
- El cambio visual (CSS, tipografía) no debe tocar `pulse.js`.

## Estructura

Sin build ni framework: HTML, JS y CSS planos. `index.html` trae su propio `<style>` y `<script>`, y luego carga en este orden: `pulse.css`, `extras.css`, `pulse.js`, `route.js`, `keys.js`, `size.js`, `smart.js`, `assist.js`, `session.js`, `demo.js`, `teoria.js`, `monitor.js`, `biblio.js`, `mezcla.js`, `estilos.js`. `onda.js` y `controladoras.js` van antes de `pulse.js`.

| Archivo | Qué hace |
|---|---|
| `index.html` | Decks, mezclador, efectos y casi todo el estilo base |
| `pulse.js` | Motor de la app: audio, decks, biblioteca y el coach/Academia (el archivo más grande, ~1600 líneas muy densas) |
| `controladoras.js` | Perfiles MIDI por controladora (FLX4, DDJ-200, otra): mensajes, SHIFT, luces, ayudas y prueba guiada. Estado de cada función en `CONTROLADORAS.md` |
| `monitor.js` | Monitor MIDI en pantalla y prueba guiada |
| `biblio.js` | Etiquetas (BPM, tono, género), corrección de grid y la Academia con temas propios. Accede a la biblioteca por `PULSE.bib` |
| `mezcla.js` | Capítulo «Mezcla entre estilos» y la evaluación de transiciones |
| `estilos.js` | Tus géneros, su teoría, favoritos (`dj_fav`) y una lección por estilo |
| `route.js` | Salida de audio: modos `stereo`, `split` y `flx4` (canales 1-2 monitores, 3-4 audífonos) |
| `keys.js` | Teclado para usar DECKS sin controladora, asignable y guardado en `localStorage` (`dj_keys`) |
| `size.js` | Ajuste de la interfaz a la pantalla (`dj_size`) |
| `smart.js` | Smart CFX, Smart Fader y transición automática; no depende de Rekordbox |
| `assist.js` | Asistente de rekordbox: ventana angosta, FLX4 en solo escucha y BPM/tono por micrófono |
| `session.js` | Registro e informe de las sesiones del asistente (`dj_assist_log`) |
| `demo.js` | Demo explicada: cada lección de la Academia se ejecuta sola, con explicación y visualización. Los guiones se asocian por título de lección |
| `onda.js` | Colores de las ondas (graves, medios, agudos), partes del tema y color de cada tiempo |
| `teoria.js` | Capítulo «Teoría musical para DJ» de la Academia: lecciones, ejemplos que suenan y sus demos |
| `logo.svg` | Símbolo de DECKS (deck A, deck B y cabezal); el ícono de la app de Mac es `desktop/build/icon.png`, el mismo dibujo a 1024px |
| `extras.css` | Se carga después de todo: úsalo para ajustes visuales sin tocar el CSS base |
| `fonts/` | Chakra Petch y JetBrains Mono locales (funcionan sin internet) |
| `desktop/` | Envoltorio Electron: `main.js`, `preload.js`, `splash.html` (apertura: solo el logo), `tags.js` (BPM y tono de las etiquetas), `prepare.js`, ayudante nativo CoreAudio en `native/` |

Detalles que ya mordieron:
- El progreso de la Academia se guarda por posición en `LESSONS`: los capítulos nuevos se agregan siempre al final (orden: teoría, mezcla, estilos).
- `pulse.js` es un módulo cerrado: desde otro archivo solo se ve lo que expone `window.PULSE`.
- `desktop/prepare.js` copia una lista fija de archivos a `desktop/app/`. Si añades un archivo que la app necesita, agrégalo ahí (así se hizo con `fonts/`).
- Una regla en `extras.css` pierde contra una más específica en el CSS base: el efecto fue que `.cfxt` seguía en 8px hasta usar `.cfxr .cfxt`.
- Las preferencias se guardan en `localStorage`, siempre dentro de `try/catch`.

## Hardware

- Equipo del usuario: Pioneer DDJ-FLX4.
- El mapa DDJ-200 viene precargado pero nunca se probó con el equipo real.
- Salida en modo `flx4`: interfaz de 4 canales, monitores en 1-2 y audífonos en 3-4. Safari no permite MIDI ni audio multicanal, por eso existe la app de Mac.

## Flujo de trabajo

- Cada cambio va en una rama `claude/<tema>`, con commit en español y Pull Request hacia `main`. Los PR se mergean con merge commit.
- Cada edición sube `version.json` en la raíz del repo (formato `2026.12.05m`, una letra por edición) y el mensaje del commit termina con `edición 05x`.
- El sitio se publica desde `main` con GitHub Pages. La app de Mac se construye a mano desde Actions → "App de Mac (DECKS)" y deja los `.dmg` en Releases; no está firmada.
- Local en Mac: `cd juegos/dj/desktop && npm install && npm start`.
- No hagas push, abras PR ni mergees sin que el usuario lo pida en ese momento.

## Diseño

- Paleta: fondo `#0b0c0e`, deck A naranja `#ff7a1a`, deck B azul `#29b6ff`, acento verde lima `#b8ff3c`. Esa identidad de color A/B es lo que reconoce el usuario: no la cambies.
- Texto mínimo de 9.5px, cifras tabulares en BPM, tiempo y pitch, foco visible y `prefers-reduced-motion` respetado.
- Piensa en una cabina real: poca luz, uso con una mano, nada que distraiga a media mezcla.

## Pendiente (solo opciones, no pedidas)

- Hot cues guardados por tema (el usuario dijo "por ahora no").
- Que el deck quepa en una pantalla de laptop sin scroll: hoy mide ~1095px de alto a 900px.
- Sugerir el siguiente tema por BPM y tonalidad (Camelot) dentro de la biblioteca, sin IA.
