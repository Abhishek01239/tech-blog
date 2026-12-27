#!/usr/bin/env bash
# Gets a machine ready to make promo videos: Hugo (same version as build.sh), numpy, and a built site.
set -euo pipefail
cd "$(dirname "$0")/../.."
V=$(sed -n 's/^HUGO_VERSION="\(.*\)"/\1/p' build.sh); H="$HOME/.local/hugo"
[ -x "$H/hugo" ] || { mkdir -p "$H"; curl -sfL "https://github.com/gohugoio/hugo/releases/download/v$V/hugo_${V}_linux-amd64.tar.gz" | tar -xz -C "$H"; }
"$H/hugo" --minify --quiet
python3 -c 'import numpy' 2>/dev/null || python3 -m pip install -q numpy
for t in ffmpeg ffprobe node; do command -v "$t" >/dev/null || { echo "Missing: $t"; exit 1; }; done
echo "Ready"
