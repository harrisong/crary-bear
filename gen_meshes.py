"""Call TencentARC/InstantMesh HF Space to generate a 3D mesh from each character image.
Pipeline: /check_input_image -> /preprocess (bg removal) -> /generate_mvs -> /make3d (OBJ + GLB).
"""
import sys, os, shutil, time, pathlib
from gradio_client import Client, handle_file

CHARS = sys.argv[1:] or ["andy", "angus", "xiaonu", "gary", "quokka"]
MODELS_DIR = pathlib.Path("/home/tplaw/crary-bear/models")
CROPS_DIR = pathlib.Path("/home/tplaw/crary-bear/crops")
MODELS_DIR.mkdir(exist_ok=True)

print(f"Processing: {CHARS}")
print(f"Connecting to TencentARC/InstantMesh...")
client = Client("TencentARC/InstantMesh", verbose=False)
print("Connected.")

for name in CHARS:
    img_path = CROPS_DIR / f"{name}.png"
    if not img_path.exists():
        print(f"[{name}] missing crop at {img_path} — skip"); continue
    out_glb = MODELS_DIR / f"{name}.glb"
    out_obj = MODELS_DIR / f"{name}.obj"
    if out_glb.exists() and out_obj.exists():
        print(f"[{name}] already have GLB + OBJ, skipping")
        continue

    t0 = time.time()
    print(f"[{name}] step 1/4: check_input_image")
    try:
        client.predict(input_image=handle_file(str(img_path)), api_name="/check_input_image")
    except Exception as e:
        print(f"  check failed: {e}"); continue

    print(f"[{name}] step 2/4: preprocess (bg removal)")
    try:
        pre_out = client.predict(
            input_image=handle_file(str(img_path)),
            do_remove_background=True,
            api_name="/preprocess",
        )
    except Exception as e:
        print(f"  preprocess failed: {e}"); continue
    print(f"  preprocessed image: {pre_out}")

    print(f"[{name}] step 3/4: generate_mvs (multi-view diffusion)")
    try:
        mvs_out = client.predict(
            input_image=handle_file(pre_out) if isinstance(pre_out, str) else pre_out,
            sample_steps=75,
            sample_seed=42,
            api_name="/generate_mvs",
        )
    except Exception as e:
        print(f"  mvs failed: {e}"); continue
    print(f"  mvs image: {mvs_out}")

    print(f"[{name}] step 4/4: make3d")
    try:
        res = client.predict(api_name="/make3d")
    except Exception as e:
        print(f"  make3d failed: {e}"); continue
    print(f"  result: {res}")

    # res is a tuple/list (obj_path, glb_path)
    obj_src, glb_src = res[0], res[1]
    if obj_src and os.path.exists(obj_src):
        shutil.copy(obj_src, out_obj)
        print(f"  wrote {out_obj}  ({os.path.getsize(out_obj)//1024} KB)")
    if glb_src and os.path.exists(glb_src):
        shutil.copy(glb_src, out_glb)
        print(f"  wrote {out_glb}  ({os.path.getsize(out_glb)//1024} KB)")
    print(f"[{name}] done in {time.time()-t0:.1f}s\n")

print("ALL DONE.")
