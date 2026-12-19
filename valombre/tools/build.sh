#!/bin/bash
# Construit l'APK debug et lance les tests automatiques.
set -e
cd "$(dirname "$0")/.."
godot --headless --path . --import >/dev/null 2>&1 || true
godot --headless --path . -- --selftest
mkdir -p build
godot --headless --path . --export-debug "Android" build/valombre-0.1.0-debug.apk
apksigner verify build/valombre-0.1.0-debug.apk && echo "APK OK : build/valombre-0.1.0-debug.apk"
