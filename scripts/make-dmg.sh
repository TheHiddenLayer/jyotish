#!/usr/bin/env bash
# Builds dist/Jyotish-<version>-arm64.dmg from the packaged app with plain hdiutil (drag-to-Applications layout).
# Used instead of electron-builder's dmgbuild, which fails here with "hdiutil: couldn't unmount ... Resource busy".
set -euo pipefail
cd "$(dirname "$0")/.."
VERSION=$(node -p "require('./package.json').version")
APP="dist/mac-arm64/Jyotish.app"
OUT="dist/Jyotish-${VERSION}-arm64.dmg"
[ -d "$APP" ] || { echo "missing $APP — run electron-builder first" >&2; exit 1; }
STAGE=$(mktemp -d)
trap 'rm -rf "$STAGE"' EXIT
ditto "$APP" "$STAGE/Jyotish.app"
ln -s /Applications "$STAGE/Applications"
rm -f "$OUT"
hdiutil create -volname "Jyotish ${VERSION}" -srcfolder "$STAGE" -fs HFS+ -format UDZO -imagekey zlib-level=9 -ov "$OUT"
hdiutil verify "$OUT"
echo "wrote $OUT"
