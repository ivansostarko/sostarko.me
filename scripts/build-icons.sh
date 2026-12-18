#!/usr/bin/env bash
# Re-render raster icons from the vector sources.
# Requires: rsvg-convert (Ubuntu: sudo apt install librsvg2-bin, macOS: brew install librsvg)
set -euo pipefail
cd "$(dirname "$0")/.."

command -v rsvg-convert >/dev/null || { echo "rsvg-convert not found (apt install librsvg2-bin / brew install librsvg)"; exit 1; }

rsvg-convert -w 32  -h 32  public/assets/logo.svg  -o public/icons/favicon-32.png
rsvg-convert -w 192 -h 192 public/assets/logo.svg  -o public/icons/icon-192.png
rsvg-convert -w 512 -h 512 public/assets/logo.svg  -o public/icons/icon-512.png
rsvg-convert -w 512 -h 512 design/maskable.svg     -o public/icons/maskable-512.png
rsvg-convert -w 180 -h 180 design/maskable.svg     -o public/icons/apple-touch-icon.png
rsvg-convert -w 1200 -h 630 design/og-image.svg    -o public/og-image.png
cp public/assets/logo.svg public/favicon.svg
echo "✔ Icons rebuilt"
