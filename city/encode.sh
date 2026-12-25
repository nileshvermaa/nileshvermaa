#!/usr/bin/env bash
# Cuts the rendered frames into looping WebP tiles plus a still of each for people who prefer reduced motion.
# usage: encode.sh <frames folder>
set -euo pipefail
F=$1; OUT=$(cd "$(dirname "$0")" && pwd)
cut() { # name, scene, crop, quality
  for m in day night; do
    ffmpeg -v error -y -framerate 15 -i "$F/$2-$m-%03d.png" -vf "crop=$3" -c:v libwebp_anim -q:v "$4" -loop 0 -compression_level 6 "$OUT/$1-$m.webp"
    ffmpeg -v error -y -i "$F/$2-$m-000.png" -vf "crop=$3" -c:v libwebp -q:v 80 "$OUT/$1-$m-still.webp"
  done
}
cut name hero 1600:1140:0:0 62 &
i=0
for n in cloudcraft plot-studio x402 sentinel effortpilot 3d-assets reel-mcp off-the-rails arrakis living-island email linkedin; do
  r=$((i / 2)); x=$((i % 2 * 800))
  if [ $r = 0 ]; then c=800:630:$x:0; else c=800:514:$x:$((116 + r * 514)); fi
  cut $n city $c 66 &
  i=$((i + 1)); [ $((i % 4)) = 0 ] && wait
done
wait
