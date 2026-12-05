# flx4-probe

Prueba nativa de CoreAudio para la DDJ-FLX4 en Mac. No es parte de DECKS: sirve para saber si macOS entrega los 4 canales (MASTER L/R + PHONES L/R) a una app nativa, y qué ve una unidad AUHAL.

1. Conecta y enciende la FLX4. Baja el volumen de monitores y audífonos.
2. Descomprime el zip y, en Terminal, dentro de la carpeta:

```bash
xattr -cr flx4-probe && chmod +x flx4-probe && ./flx4-probe
```

3. Sigue las preguntas (te pide decir dónde oyes cada canal).
4. Pega en el chat el contenido de `flx4-probe-report.txt` (queda en la misma carpeta).
