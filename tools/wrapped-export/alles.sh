#!/bin/bash
# alle kaarten opnemen en per kaart een mp4 maken
cd "$(dirname "$0")"
python3 staven.py
# eerst: npm run build en npx vite preview --port 4173 --strictPort
node exporteer.cjs export > export.log 2>&1
mkdir -p mp4
for d in export/*/; do
  n=$(basename $d)
  if [[ $n == *bericht* ]]; then
    ffmpeg -v error -y -framerate 30 -i $d/%05d.jpg -i ../../site/public/media/wrapped/bericht-sterrenstof.m4a -c:v libx264 -pix_fmt yuv420p -crf 18 -preset slow -c:a aac -b:a 192k -movflags +faststart mp4/$n.mp4
  else
    ffmpeg -v error -y -framerate 30 -i $d/%05d.jpg -c:v libx264 -pix_fmt yuv420p -crf 18 -preset slow -movflags +faststart mp4/$n.mp4
  fi
done
echo klaar >> export.log
