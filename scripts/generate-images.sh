#!/usr/bin/env bash
# Generates catalogue imagery from scripts/image-prompts.json via Replicate (google/nano-banana-2-lite).
# Usage: REPLICATE_API_TOKEN=... scripts/generate-images.sh [key-prefix-or-key ...]
# Keys look like "products/pebble-mug"; output goes to public/images/<key>.webp. Existing files are skipped.
set -u
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PROMPTS="$ROOT/scripts/image-prompts.json"
OUT="$ROOT/public/images"
: "${REPLICATE_API_TOKEN:?Set REPLICATE_API_TOKEN}"
export ROOT PROMPTS OUT REPLICATE_API_TOKEN

gen_one() {
  key="$1"
  dest="$OUT/$key.webp"
  [ -s "$dest" ] && { echo "skip  $key"; return 0; }
  mkdir -p "$(dirname "$dest")"
  prompt=$(jq -r --arg k "$key" '.[$k]' "$PROMPTS")
  ratio="4:3"; [ "$key" = "hero/home" ] && ratio="16:9"
  tmp="$dest.tmp.jpg"
  for attempt in 1 2; do
    body=$(jq -n --arg p "$prompt" --arg r "$ratio" '{input:{prompt:$p,aspect_ratio:$r,output_format:"jpg"}}')
    resp=$(curl -s -X POST https://api.replicate.com/v1/models/google/nano-banana-2-lite/predictions \
      -H "Authorization: Bearer $REPLICATE_API_TOKEN" -H "Content-Type: application/json" -H "Prefer: wait=60" -d "$body")
    status=$(echo "$resp" | jq -r '.status // "error"')
    get=$(echo "$resp" | jq -r '.urls.get // empty')
    n=0
    while [ "$status" = "starting" ] || [ "$status" = "processing" ]; do
      [ $n -gt 60 ] && break
      sleep 3; n=$((n+1))
      resp=$(curl -s "$get" -H "Authorization: Bearer $REPLICATE_API_TOKEN")
      status=$(echo "$resp" | jq -r '.status // "error"')
    done
    if [ "$status" = "succeeded" ]; then
      url=$(echo "$resp" | jq -r 'if (.output|type)=="array" then .output[0] else .output end')
      if curl -s -L "$url" -o "$tmp" && cwebp -quiet -q 82 -resize 1600 0 "$tmp" -o "$dest"; then
        rm -f "$tmp"; echo "ok    $key"; return 0
      fi
    fi
    echo "retry $key (attempt $attempt, status $status)" >&2
    rm -f "$tmp"
  done
  echo "FAIL  $key" >&2; return 1
}
export -f gen_one

if [ $# -gt 0 ]; then
  keys=$(jq -r 'keys[]' "$PROMPTS" | grep -E "^($(IFS='|'; echo "$*"))" || true)
else
  keys=$(jq -r 'keys[]' "$PROMPTS")
fi
echo "$keys" | xargs -P 6 -I{} bash -c 'gen_one "$@"' _ {}
