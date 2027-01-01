#!/usr/bin/env bash
# Publish a live update to Android and iPhone: ./publish.sh "What changed"
# Stops if no build in releases.txt would get it. Without a message it only checks.
set -euo pipefail
cd "$(dirname "$0")/mobile"
message=${1:-}

if [ -n "$message" ] && [ -n "$(git status --porcelain .)" ]; then
  echo "✗ Commit or stash the changes in mobile/ first." >&2
  exit 1
fi

ok=true
for platform in android ios; do
  hash=$(npx expo-updates fingerprint:generate --platform "$platform" | jq -er .hash)
  reached=$(awk -v p="$platform" -v h="$hash" '$1 == p && $3 == h { printf " %s", $2 }' ../releases.txt)
  if [ -n "$reached" ]; then
    echo "✓ $platform $hash reaches$reached"
  else
    echo "✗ $platform $hash: no released app would get this" >&2
    ok=false
  fi
done
$ok || exit 1

[ -n "$message" ] || exit 0
for platform in android ios; do
  npx eas-cli update --channel production --environment production \
    --platform "$platform" --message "$message" --non-interactive
done
