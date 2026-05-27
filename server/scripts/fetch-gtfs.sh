#!/usr/bin/env bash
# downloads otd delhi static gtfs and extracts the files we need.
# stop_times.txt is 136MB so we don't commit it; this script grabs it on demand.
set -e

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/data"
ZIP="$DIR/gtfs.zip"
URL="https://otd.delhi.gov.in/data/static/"

if [ -z "${OTD_KEY:-}" ]; then
  echo "OTD_KEY env var required" >&2
  exit 1
fi

mkdir -p "$DIR"
echo "fetching csrf token..."
CSRF=$(curl -sS -c "$DIR/.cookies" "$URL" | grep -oE "csrfmiddlewaretoken[^>]*value='[^']+" | head -1 | sed "s/.*value='//")

echo "downloading gtfs zip (~55MB)..."
curl -sS -b "$DIR/.cookies" -L -X POST "$URL" \
  -H "Referer: $URL" \
  --data-urlencode "csrfmiddlewaretoken=$CSRF" \
  --data-urlencode "dataDownloaded=routes" \
  --data-urlencode "usageType=NonCommercial" \
  --data-urlencode "purpose=R&D" \
  -o "$ZIP"

echo "extracting..."
cd "$DIR"
unzip -o "$ZIP" stop_times.txt stops.txt trips.txt routes.txt >/dev/null
rm -f .cookies "$ZIP"
echo "done: $(ls -lh stop_times.txt stops.txt trips.txt routes.txt | awk '{print $5, $9}')"
