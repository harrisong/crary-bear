"""Generate 3D meshes via Hunyuan3D-2 Mini (local)."""
import sys, time, pathlib
from PIL import Image

CHARS = sys.argv[1:] or ["andy", "angus", "xiaonu", "gary", "quokka"]
MODELS = pathlib.Path("/home/tplaw/crary-bear/models")
CROPS  = pathlib.Path("/home/tplaw/crary-bear/crops")
MODELS.mkdir(exist_ok=True)

print("loading Hunyuan3D-2 mini pipeline...")
t0 = time.time()
import torch
from hy3dgen.shapegen import Hunyuan3DDiTFlowMatchingPipeline
from hy3dgen.rembg import BackgroundRemover

pipe = Hunyuan3DDiTFlowMatchingPipeline.from_pretrained(
    "tencent/Hunyuan3D-2",
    subfolder="hunyuan3d-dit-v2-0",   # FULL model (not mini) — better on stylized inputs
    device="cuda",
    dtype=torch.float16,
)
rembg = BackgroundRemover()
print(f"loaded in {time.time()-t0:.1f}s")

PROC = pathlib.Path("/home/tplaw/crary-bear/crops_proc")
PROC.mkdir(exist_ok=True)

for name in CHARS:
    img_path = CROPS / f"{name}.png"
    if not img_path.exists():
        print(f"[{name}] missing crop"); continue
    out_glb = MODELS / f"{name}.glb"
    print(f"[{name}] generating...")
    t = time.time()
    img = Image.open(img_path).convert("RGBA")
    # Our crops already have proper color-keyed alpha. Only run rembg on photos (quokka).
    arr_a = img.getchannel("A").getextrema()
    if arr_a == (255, 255):  # no transparency = still a photo, needs rembg
        img = rembg(img)
    img.save(PROC / f"{name}.png")
    mesh = pipe(image=img, num_inference_steps=50, octree_resolution=256, guidance_scale=5.5)[0]
    mesh.export(str(out_glb))
    print(f"[{name}] wrote {out_glb} ({out_glb.stat().st_size//1024}KB)  in {time.time()-t:.1f}s")

print("ALL DONE.")
