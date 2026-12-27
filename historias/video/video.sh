#!/usr/bin/env bash
# Video vertical completo. Uso: video/video.sh guion.json CARPETA_DEL_MODELO CARPETA_SALIDA [python]
set -euo pipefail
cd "$(dirname "$0")/.."
guion=$1 modelo=$2 sal=$3 py=${4:-python3}
"$py" video/sonido.py "$guion" "$modelo" "$sal"
n=$(node -p "const g=JSON.parse(require('fs').readFileSync('$sal/guion.json'));Math.floor(g.duracion*g.fps)")
a=$((n / 3)) b=$((2 * n / 3)) pids=()
node video/grabar.mjs "$sal" "$sal/t1.mp4" --desde 0 --hasta $a & pids+=($!)
node video/grabar.mjs "$sal" "$sal/t2.mp4" --desde $a --hasta $b & pids+=($!)
node video/grabar.mjs "$sal" "$sal/t3.mp4" --desde $b --hasta $n & pids+=($!)
for p in "${pids[@]}"; do wait "$p"; done
printf "file '%s'\n" t1.mp4 t2.mp4 t3.mp4 > "$sal/tramos.txt"
nombre=$(basename "$guion" .json)
ffmpeg -y -loglevel error -f concat -safe 0 -i "$sal/tramos.txt" -i "$sal/banda.wav" -map 0:v -map 1:a -c:v copy \
  -af loudnorm=I=-14:TP=-1.5:LRA=11 -ar 48000 -c:a aac -b:a 192k -movflags +faststart -shortest "$sal/$nombre.mp4"
echo "listo: $sal/$nombre.mp4"
