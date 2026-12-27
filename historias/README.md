# Historias 3D

Personajes en 3D que cuentan historias en español. El primero es el Rey Aurelio. Es un espacio aparte de los estudios en inglés de `examples/`.

```sh
pnpm install
pnpm dev      # http://localhost:4190
pnpm build    # dist/index.html: un solo archivo con todo dentro
pnpm test
```

## Rey Aurelio, "el dorado"

- **Quién es:** un león rey que recibe al atardecer a quien quiera sentarse a escuchar.
- **Carácter:** sabio y pausado, con un punto de picardía.
- **Cómo habla:** frases cortas, imágenes concretas, de tú. Nunca regaña ni explica la moraleja: termina con una pregunta.
- **Aspecto:** melena del oro al caoba, ojos ámbar, pómulos altos y mirada firme, corona con granates, manto granate con soles bordados.
- **Frase:** «Muchos me piden respuestas. A los que aprecio, les regalo preguntas.»

## Cómo crecer

| Para añadir | Dónde |
| --- | --- |
| Una historia | un bloque más en `src/historias/aurelio.js` |
| Un gesto | una pose más en `GESTOS`, en `src/personajes/aurelio/aurelio.js` |
| Un personaje | escultura en `blender/<nombre>.py` (reutiliza `esculpir.py`) y carpeta en `src/personajes/`, con `{ grupo, foco, gesto, hablar, calma, actualizar }` |
| Un escenario | archivo en `src/escenarios/`, con `{ grupo, cielo, suelo, densidad, actualizar }` |

`src/comun/narrador.js` lleva el ritmo del relato sin depender de la pantalla, para poder usarlo también en los videos.

## Videos

`video/` graba historias en vertical (1080×1920, 30 cuadros por segundo) con el mismo rey y el mismo trono. El guion es un JSON con frases, gestos y pausas; la boca y los subtítulos siguen el audio.

```sh
video/video.sh video/acertijo-promesa.json CARPETA_DEL_MODELO CARPETA_SALIDA python
```

Necesita `ffmpeg`, Playwright con Chromium y, en Python, `sherpa-onnx`, `soundfile`, `scipy` y `numpy`. La voz es sintética: el modelo [Supertonic 3](https://huggingface.co/Supertone/supertonic-3) (licencia OpenRAIL-M) en formato sherpa-onnx, voz 6 con el tono un poco más grave. El modelo no se guarda aquí. La música y el ambiente los genera `sonido.py`, sin grabaciones de terceros.

### Películas

Un guion con `"pelicula"` usa su propio mundo: `src/peliculas/<nombre>.js` dirige las tomas a partir de los tiempos de cada frase, `src/escenarios/selva.js` es el escenario y `src/personajes/fabula/` tiene al reparto (Chispa el dragón, Luna la unicornio, el mono, el alien y el robot). `voces` da a cada personaje su voz; `efectos` coloca los sonidos respecto a una frase. La primera es `video/dragon-sin-fuego.json`.

Una voz con `mezcla` usa [Kokoro 82M](https://huggingface.co/hexgrad/Kokoro-82M) (licencia Apache 2.0, paquete `kokoro-multi-lang-v1_0` de sherpa-onnx) en español latino, y combina timbres: `{"alex": 0.5, "onyx": 0.5}`. Pide además `onnxruntime`, `phonemizer-fork` y `espeakng-loader`, y la carpeta de ese modelo en lugar de la de Supertonic. `velocidad` acelera frases y pausas; `apretar` acorta las frases ya dichas sin cambiar el tono; `vol` baja un efecto. Cada frase queda guardada en `CARPETA_SALIDA/voces`, así que cambiar la música o los efectos no altera las voces.

Para volver a esculpir a alguien del reparto: `python blender/fabula.py chispa` (o `luna`, `mono`, `alien`, `robot`). Deja el `.glb` que usa la película y un `.blend` en `blender/fabula/`.

## Escultura

`blender/aurelio.blend` se abre en Blender 4.5 o posterior. Se regenera, junto con el `.glb`, con el paquete `bpy` 4.5 y `scikit-image` (Python 3.11):

```sh
python blender/aurelio.py                          # modelo final
python blender/aurelio.py --rapido --previa salida  # borrador con cuatro vistas
```

El `.blend` incluye pelo real, hebra por hebra, para renders y videos. La página usa la versión ligera, con mechones esculpidos. Con `--sin-pelo` se genera más rápido.

Regenerar sobrescribe el `.blend`: guarda con otro nombre los cambios que hagas a mano. La página usa el `.glb`, no el `.blend`.

Todo el modelo es propio. El manto se simuló como tela en Blender. Los movimientos son animación de autor, no simulación.
