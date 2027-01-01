#!/usr/bin/env bash
# Add a released build to releases.txt: ./record.sh <app.apk | app.aab | app.xcarchive>
# Reads the version and fingerprint from the build itself.
set -euo pipefail
build=${1%/}
list="$(dirname "$0")/releases.txt"

case $build in
  *.apk | *.aab)
    platform=android
    hash=$(unzip -p "$build" '*assets/fingerprint')
    version=$(unzip -p "$build" '*assets/app.config' | jq -er '.android.version // .version') ;;
  *.xcarchive)
    platform=ios
    hash=$(cat "$build"/Products/Applications/*.app/EXUpdates.bundle/fingerprint)
    version=$(plutil -extract ApplicationProperties.CFBundleShortVersionString raw "$build/Info.plist") ;;
  *) echo "Not an .apk, .aab or .xcarchive: $build" >&2; exit 1 ;;
esac
[[ $hash =~ ^[0-9a-f]{40}$ ]] || { echo "✗ No fingerprint in $build" >&2; exit 1; }

line="$platform $version $hash"
grep -qxF "$line" "$list" || echo "$line" >> "$list"
echo "✓ $line"
