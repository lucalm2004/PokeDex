#!/usr/bin/env bash
# Prepara el sonido del vídeo a partir de los archivos de ElevenLabs:
#  - iguala el volumen de cada frase de la voz (assets/vo*.mp3 -> assets/voz-*.mp3)
#  - recorta la base de hip hop desde donde entra con fuerza y la baja sola cuando habla la voz
# Los inicios de cada frase (STARTS) son los mismos que usa index.html.
set -euo pipefail
cd "$(dirname "$0")/assets"
STARTS=(0.6 4.8 8.4 11.4 13.8 16.8 22.2 27.6)
LEN=33.6      # duración del vídeo
OFFSET=4.8    # la base entra con fuerza en el segundo 9.6: así coincide con el primer popup

inputs=(); filter=""; mix=""
for i in "${!STARTS[@]}"; do
  ffmpeg -v error -y -i "vo$i.mp3" -af "loudnorm=I=-15:TP=-1.5:LRA=11,aresample=48000" -ac 2 "voz-$i.mp3"
  inputs+=(-i "voz-$i.mp3")
  ms=$(awk "BEGIN{printf \"%d\", ${STARTS[$i]}*1000}")
  filter+="[$((i+1)):a]adelay=${ms}|${ms}[v$i];"
  mix+="[v$i]"
done
ffmpeg -v error -y -ss "$OFFSET" -t "$LEN" -i beat.mp3 "${inputs[@]}" -filter_complex \
  "${filter}${mix}amix=inputs=${#STARTS[@]}:normalize=0,apad=whole_dur=${LEN}[voz];\
   [0:a]volume=0.62[base];\
   [base][voz]sidechaincompress=threshold=0.02:ratio=9:attack=15:release=320:makeup=1[duck];\
   [duck]afade=t=in:d=0.05,afade=t=out:st=$(awk "BEGIN{print $LEN-1.8}"):d=1.8[out]" \
  -map "[out]" -t "$LEN" -b:a 192k musica.mp3
echo "listo: assets/musica.mp3 y assets/voz-0..7.mp3"
