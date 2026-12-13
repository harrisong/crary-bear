#!/usr/bin/env bash
# Downloads Kenney CC0 asset kits into ./models/scenes/<slug>/
# All packs confirmed via HEAD request to Kenney.nl (CC0, free to redistribute).
# Re-running is safe: existing kit folders are skipped.
set -euo pipefail
cd "$(dirname "$0")"
DEST="models/scenes"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

fetch() {
  local slug="$1" url="$2"
  local out="$DEST/$slug"
  if [ -d "$out" ] && [ -n "$(ls -A "$out" 2>/dev/null)" ]; then
    echo "  ✓ $slug already present — skipping"
    return
  fi
  mkdir -p "$out"
  echo "  ↓ $slug"
  curl -sSL -o "$TMP/$slug.zip" "$url"
  unzip -q -o "$TMP/$slug.zip" -d "$out"
  rm "$TMP/$slug.zip"
  # Flatten: move all .glb files + Textures/ to the kit root, drop the rest.
  for src in "$out/Models/GLB format" "$out/Models/GLTF format"; do
    [ -d "$src" ] || continue
    find "$src" -maxdepth 1 -name '*.glb' -exec mv -t "$out/" {} +
    [ -d "$src/Textures" ] && mv "$src/Textures" "$out/Textures" 2>/dev/null || true
  done
  rm -rf "$out/Models" "$out/Previews" "$out/Isometric" "$out/Side"
}

mkdir -p "$DEST"
echo "Fetching Kenney CC0 kits into $DEST/ ..."
fetch city-industrial "https://kenney.nl/media/pages/assets/city-kit-industrial/0ec35b139d-1788171848/kenney_city-kit-industrial_2.0.zip"
fetch retro-urban     "https://kenney.nl/media/pages/assets/retro-urban-kit/8314d4db22-1738147509/kenney_retro-urban-kit.zip"
fetch train           "https://kenney.nl/media/pages/assets/train-kit/cf8521d625-1727040883/kenney_train-kit.zip"
fetch dungeon         "https://kenney.nl/media/pages/assets/modular-dungeon-kit/7bed87605b-1771926065/kenney_modular-dungeon-kit_1.0.zip"
fetch space           "https://kenney.nl/media/pages/assets/modular-space-kit/8261428a47-1771146076/kenney_modular-space-kit_1.0.zip"
fetch survival        "https://kenney.nl/media/pages/assets/survival-kit/4065a8185b-1712149243/kenney_survival-kit.zip"
fetch furniture       "https://kenney.nl/media/pages/assets/furniture-kit/440e0608a4-1677580847/kenney_furniture-kit.zip"
echo "Done. All kits in $DEST/ (CC0 — kenney.nl)."
