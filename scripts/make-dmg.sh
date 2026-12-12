#!/usr/bin/env bash
# Writes the release artifacts from the packaged app, and only from one that passes the release checks:
#   dist/Jyotish-<version>-arm64-mac.zip  ditto, as Apple recommends for a signed app (symlinks and metadata kept)
#   dist/Jyotish-<version>-arm64.dmg      plain hdiutil, drag-to-Applications layout (used instead of electron-builder's
#                                         dmgbuild, which fails here with "hdiutil: couldn't unmount ... Resource busy")
#
# Every artifact a user can download is gated: electron-builder.yml builds only the app folder
# (dist/mac-arm64/Jyotish.app), and this script writes the zip and the DMG after scripts/check-packaged.mjs passed on
# it (fuses, hardened runtime, entitlements, an ad-hoc signature, no e2e artifact flag, the launch policy, the engine
# host under the fuses and a smoke run). The zip and DMG of this version left by an earlier build are deleted before
# the check, so a bundle that fails it (built with the e2e configuration, say, or with wrong fuses or signature) leaves
# neither in dist/. Each artifact is verified after it is written: the zip is unpacked and its app's signature checked
# (codesign --verify --deep --strict), the DMG's checksum is checked (hdiutil verify).
set -euo pipefail
cd "$(dirname "$0")/.."
VERSION=$(node -p "require('./package.json').version")
APP="dist/mac-arm64/Jyotish.app"
ZIP="dist/Jyotish-${VERSION}-arm64-mac.zip"
DMG="dist/Jyotish-${VERSION}-arm64.dmg"
[ -d "$APP" ] || { echo "missing $APP — run electron-builder first" >&2; exit 1; }
for old in "$ZIP" "$ZIP.blockmap" "$DMG"; do
  if [ -e "$old" ]; then rm -f "$old" && echo "make-dmg: removed the earlier $old"; fi
done
node scripts/check-packaged.mjs "$APP" || { echo "make-dmg: $APP fails the release checks; no zip or DMG written" >&2; exit 1; }
STAGE=$(mktemp -d)
trap 'rm -rf "$STAGE"' EXIT

ditto -c -k --sequesterRsrc --keepParent "$APP" "$ZIP"
mkdir "$STAGE/unzipped"
ditto -x -k "$ZIP" "$STAGE/unzipped"
codesign --verify --deep --strict "$STAGE/unzipped/Jyotish.app" || { rm -f "$ZIP"; echo "make-dmg: the app in $ZIP does not verify; zip removed" >&2; exit 1; }
echo "wrote $ZIP"

mkdir "$STAGE/dmg"
ditto "$APP" "$STAGE/dmg/Jyotish.app"
ln -s /Applications "$STAGE/dmg/Applications"
hdiutil create -volname "Jyotish ${VERSION}" -srcfolder "$STAGE/dmg" -fs HFS+ -format UDZO -imagekey zlib-level=9 -ov "$DMG"
hdiutil verify "$DMG" || { rm -f "$DMG"; echo "make-dmg: $DMG does not verify; DMG removed" >&2; exit 1; }
echo "wrote $DMG"
