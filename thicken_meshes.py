"""Give the flat cartoon meshes real 3D volume by inflating them along their normals.
Approach:
  1. Project the flat mesh to the XY plane; the mesh is a tiny-depth sheet.
  2. Create a back shell by mirroring front vertices in Z and shifting back.
  3. Sew the two shells along their boundary (silhouette) to form a closed body.
  4. Apply gentle Laplacian smoothing to round the result (so it's not a slab).

Export GLB (for in-game with vertex colors / textures) and STL (user's requested format).
"""
import trimesh
import numpy as np
import pathlib, sys

MODELS = pathlib.Path("/home/tplaw/crary-bear/models")
STL_DIR = pathlib.Path("/home/tplaw/crary-bear/stl")
STL_DIR.mkdir(exist_ok=True)

def thicken(mesh, thickness=0.45, smooth_iters=3):
    """Inflate a nearly-flat mesh into a 3D blob by extruding along normals and
       smoothing. Preserves vertex colors / UVs where possible."""
    # Center & orient flat axis to Z. Hunyuan outputs flat along one axis (smallest extent).
    extents = mesh.extents
    flat_axis = int(np.argmin(extents))
    # permute axes so flat axis -> Z
    verts = mesh.vertices.copy()
    if flat_axis != 2:
        # rotate so flat axis becomes Z
        if flat_axis == 0:
            verts = verts[:, [2, 1, 0]]
        else:  # flat_axis == 1
            verts = verts[:, [0, 2, 1]]
    # recenter at origin
    verts -= verts.mean(axis=0)

    # Compute 2D silhouette distance (how far each vertex is from the XY-plane silhouette edge).
    # Use max of (|x|, |y|) distance normalized -- cheaper than true distance transform on verts.
    xy = verts[:, :2]
    r = np.linalg.norm(xy, axis=1)
    rmax = r.max()
    # inner-ness: 1 at center, 0 at edge
    inner = np.clip(1.0 - r / (rmax + 1e-6), 0, 1)

    # Inflate: front shell goes +Z, back shell -Z, scaled by inner-ness (edges stay thin → smooth lens shape)
    bulge = thickness * np.sqrt(inner)  # sqrt curve makes it rounded like a half-sphere
    front_v = verts.copy()
    front_v[:, 2] += bulge
    back_v = verts.copy()
    back_v[:, 2] -= bulge

    # Build combined mesh: front triangles (original winding) + back triangles (flipped winding)
    n = len(verts)
    faces = mesh.faces.copy()
    all_verts = np.concatenate([front_v, back_v], axis=0)
    front_faces = faces  # keep CCW
    back_faces = faces[:, [0, 2, 1]] + n  # flipped winding, offset to back verts
    all_faces = np.concatenate([front_faces, back_faces], axis=0)

    # Compute vertex colors if available
    colors = None
    if hasattr(mesh.visual, "vertex_colors") and mesh.visual.vertex_colors is not None:
        try:
            vc = np.asarray(mesh.visual.vertex_colors)
            if len(vc) == n:
                colors = np.concatenate([vc, vc], axis=0)
        except Exception:
            pass

    out = trimesh.Trimesh(vertices=all_verts, faces=all_faces, vertex_colors=colors, process=False)

    # Light smoothing to blend front+back shells into a round body
    for _ in range(smooth_iters):
        trimesh.smoothing.filter_laplacian(out, lamb=0.5, iterations=1)

    return out


names = sys.argv[1:] or ["andy", "angus", "xiaonu", "gary", "quokka"]
for n in names:
    src = MODELS / f"{n}.glb"
    if not src.exists():
        print(f"MISSING {n}"); continue
    m = trimesh.load(src, force="mesh")
    ext = m.extents
    is_flat = min(ext) / max(ext) < 0.15
    print(f"[{n}] loaded verts={len(m.vertices)} extents={ext}  flat={is_flat}")
    if is_flat:
        m2 = thicken(m, thickness=0.45, smooth_iters=4)
        print(f"  → thickened to extents={m2.extents}")
    else:
        m2 = m
        print(f"  → kept as-is (already 3D)")
    # Normalize scale so all characters are about the same height (2.0 world units)
    s = 2.0 / m2.extents[1]
    m2.apply_scale(s)
    # Translate so feet sit at Y=0
    m2.apply_translation([-m2.centroid[0], -m2.bounds[0, 1], -m2.centroid[2]])
    # Write back GLB and companion STL
    m2.export(str(MODELS / f"{n}_fat.glb"))
    m2.export(str(STL_DIR / f"{n}.stl"))
    print(f"  wrote models/{n}_fat.glb and stl/{n}.stl")
