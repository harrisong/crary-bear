"""Bake the input character image as a PBR texture onto each _fat.glb using
   planar projection (XY → UV). Writes models/<name>_tex.glb which the game loads.

   Projection convention: character faces +Z in the mesh frame.
   - u = (x - min_x) / x_range          (NO X flip: image left = low-X vertex)
   - v = 1 - (y - min_y) / y_range      (flip Y: head at image top = v=0)

   The back of the mesh (-Z side) ends up with a mirrored copy of the image,
   which is acceptable for a side-scrolling / front-facing camera game.
"""
import trimesh
import numpy as np
import pathlib, sys
from PIL import Image

MODELS = pathlib.Path("/home/tplaw/crary-bear/models")
CROPS  = pathlib.Path("/home/tplaw/crary-bear/crops")

names = sys.argv[1:] or ["andy", "angus", "xiaonu", "gary", "quokka"]

for n in names:
    glb_src = MODELS / f"{n}_fat.glb"
    img_src = CROPS / f"{n}.png"
    if not glb_src.exists():
        print(f"MISSING {glb_src}"); continue
    if not img_src.exists():
        print(f"MISSING {img_src}"); continue

    mesh = trimesh.load(glb_src, force="mesh", process=False)
    v = mesh.vertices
    bb_min = v.min(axis=0); bb_max = v.max(axis=0)
    sx = max(bb_max[0] - bb_min[0], 1e-6)
    sy = max(bb_max[1] - bb_min[1], 1e-6)
    u = (v[:, 0] - bb_min[0]) / sx
    uv_v = 1.0 - (v[:, 1] - bb_min[1]) / sy
    uvs = np.stack([u, uv_v], axis=-1).astype(np.float32)

    img = Image.open(img_src).convert("RGBA")

    # Attach as TextureVisuals so GLB export embeds the texture + UVs
    mat = trimesh.visual.material.PBRMaterial(
        name=f"{n}_mat",
        baseColorTexture=img,
        metallicFactor=0.0,
        roughnessFactor=0.85,
        doubleSided=True,
    )
    mesh.visual = trimesh.visual.TextureVisuals(uv=uvs, image=img, material=mat)

    out = MODELS / f"{n}_tex.glb"
    mesh.export(out)
    print(f"[{n}] wrote {out}  ({out.stat().st_size//1024}KB,  verts={len(v)})")
