"""Apply Hunyuan3D-Paint (texture generation) to each character's shape mesh.
Produces proper around-the-body textures (not just planar projection)."""
import sys, time, pathlib
import torch
from PIL import Image

CHARS = sys.argv[1:] or ["andy", "angus", "xiaonu", "gary", "quokka"]
MODELS = pathlib.Path("/home/tplaw/crary-bear/models")
CROPS  = pathlib.Path("/home/tplaw/crary-bear/crops")

print("loading paint pipeline (first run downloads ~5GB)...")
t0 = time.time()
from hy3dgen.texgen import Hunyuan3DPaintPipeline
pipe = Hunyuan3DPaintPipeline.from_pretrained("tencent/Hunyuan3D-2")
print(f"loaded in {time.time()-t0:.1f}s")

import trimesh
for n in CHARS:
    glb = MODELS / f"{n}_fat.glb"
    img_p = CROPS / f"{n}.png"
    if not glb.exists():
        print(f"[{n}] missing GLB"); continue
    if not img_p.exists():
        print(f"[{n}] missing image"); continue
    img = Image.open(img_p).convert("RGBA")
    mesh = trimesh.load(glb, force="mesh", process=False)
    t = time.time()
    print(f"[{n}] painting ({len(mesh.vertices)} verts)...")
    textured = pipe(mesh, image=img)
    out = MODELS / f"{n}_painted.glb"
    textured.export(str(out))
    print(f"[{n}] wrote {out} ({out.stat().st_size//1024}KB)  in {time.time()-t:.1f}s")

print("ALL DONE")
