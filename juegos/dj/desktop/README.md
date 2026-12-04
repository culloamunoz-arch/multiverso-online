# DECKS · Escuela DJ — app de Mac

Envuelve la app web en Electron (Chromium) para tener MIDI de la DDJ-FLX4 y audio de 4 canales, que Safari no permite.

- Construir: Actions → "App de Mac (DECKS)" → Run workflow. Deja los `.dmg` en Releases.
- Local (en un Mac): `cd juegos/dj/desktop && npm install && npm start`.
- Sin firmar: la primera vez, clic derecho sobre la app → Abrir (o `xattr -cr "/Applications/DECKS Escuela DJ.app"`).
