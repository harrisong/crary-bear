"""Re-saturate + brighten the baked Hunyuan3DPaint textures in each _painted.glb.
Writes _painted.glb in-place with punchier colors.
"""
import trimesh, numpy as np, pathlib, sys
from PIL import Image, ImageEnhance

MODELS = pathlib.Path("/home/tplaw/crary-bear/models")
names = sys.argv[1:] or ["andy","angus","xiaonu","gary","quokka"]

for n in names:
    p = MODELS / f"{n}_painted.glb"
    if not p.exists():
        print(f"MISSING {n}"); continue
    m = trimesh.load(p, force="mesh", process=False)
    mat = m.visual.material
    if not hasattr(mat, "baseColorTexture") or mat.baseColorTexture is None:
        print(f"[{n}] no texture, skip"); continue
    img = mat.baseColorTexture.convert("RGB")
    # Measure pre-saturation
    pre = np.array(img, dtype=float)
    pre_sat = ((pre.max(-1) - pre.min(-1)) / np.clip(pre.max(-1), 1, 255)).mean()

    # Boost: saturation x1.6, brightness x1.1, contrast x1.08
    img = ImageEnhance.Color(img).enhance(1.6)
    img = ImageEnhance.Brightness(img).enhance(1.10)
    img = ImageEnhance.Contrast(img).enhance(1.08)

    post = np.array(img, dtype=float)
    post_sat = ((post.max(-1) - post.min(-1)) / np.clip(post.max(-1), 1, 255)).mean()

    mat.baseColorTexture = img
    m.visual = trimesh.visual.TextureVisuals(uv=m.visual.uv, image=img, material=mat)
    m.export(str(p))
    print(f"[{n}] saturation {pre_sat:.3f} → {post_sat:.3f},  wrote {p.stat().st_size//1024}KB")
