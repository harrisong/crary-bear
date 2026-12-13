"""Reproducible, non-destructive cleanup of the five painted character assets.

Run with the existing asset environment:
    .venv/bin/python tools/refine_models.py

Writes models/<id>_refined.glb plus model-quality-report.json. UV charts and
vertex order are preserved; smoothing and normals operate on welded positions
so that a texture seam never becomes a shading or geometry seam.
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path

import cv2
import numpy as np
from PIL import Image
from scipy.sparse import coo_matrix
import trimesh

ROOT = Path(__file__).resolve().parents[1]
CHARACTERS = ("andy", "angus", "xiaonu", "gary", "quokka")
VERSION = 1


def smoothstep(lo, hi, value):
    t = np.clip((value - lo) / (hi - lo), 0, 1)
    return t * t * (3 - 2 * t)


def refine_geometry(mesh, iterations=5, displacement_limit=0.0015):
    """Repair UV-split normals and gently de-noise without changing UV layout."""
    vertices = np.asarray(mesh.vertices, dtype=np.float64)
    faces = np.asarray(mesh.faces, dtype=np.int64)
    height = max(float(np.ptp(vertices[:, 1])), 1e-6)
    tolerance = height * 1e-7
    _, inverse, counts = np.unique(
        np.round(vertices / tolerance).astype(np.int64),
        axis=0, return_inverse=True, return_counts=True,
    )
    welded = np.column_stack([
        np.bincount(inverse, weights=vertices[:, axis], minlength=len(counts)) / counts
        for axis in range(3)
    ])
    triangles = inverse[faces]
    cross = np.cross(welded[triangles[:, 1]] - welded[triangles[:, 0]],
                     welded[triangles[:, 2]] - welded[triangles[:, 0]])
    valid = (np.linalg.norm(cross, axis=1) > height * height * 1e-12)
    triangles = triangles[valid]
    faces = faces[valid]
    if not len(triangles):
        raise ValueError("Asset has no non-degenerate triangles")

    a = triangles[:, [0, 1, 2]].ravel()
    b = triangles[:, [1, 2, 0]].ravel()
    rows, cols = np.concatenate([a, b]), np.concatenate([b, a])
    adjacency = coo_matrix((np.ones(len(rows)), (rows, cols)),
                           shape=(len(welded), len(welded))).tocsr()
    adjacency.data[:] = 1
    degree = np.asarray(adjacency.sum(axis=1)).ravel()
    connected = degree > 0
    degree = np.maximum(degree, 1)
    original = welded.copy()
    normalized_y = (welded[:, 1] - vertices[:, 1].min()) / height
    # Eyes, muzzle, hairline and soles keep more of their original sculpt.
    mobility = 1 - 0.65 * smoothstep(0.63, 0.85, normalized_y)
    mobility *= 0.45 + 0.55 * smoothstep(0.02, 0.13, normalized_y)
    mobility *= connected
    for _ in range(iterations):
        # Paired Taubin steps remove high-frequency bumps without the shrinkage
        # of an ordinary repeated Laplacian blur.
        for amount in (0.38, -0.4):
            delta = adjacency @ welded / degree[:, None] - welded
            welded += amount * delta * mobility[:, None]
        offset = welded - original
        lengths = np.linalg.norm(offset, axis=1)
        welded = original + offset * np.minimum(
            1, height * displacement_limit / np.maximum(lengths, 1e-15)
        )[:, None]

    # Area-weighted normals are shared at geometric vertices, then expanded
    # back to the original UV-split vertex buffer. No UV welding/reprojection.
    cross = np.cross(welded[triangles[:, 1]] - welded[triangles[:, 0]],
                     welded[triangles[:, 2]] - welded[triangles[:, 0]])
    normal = np.zeros_like(welded)
    for corner in range(3):
        np.add.at(normal, triangles[:, corner], cross)
    normal_lengths = np.linalg.norm(normal, axis=1)
    normal /= np.maximum(normal_lengths[:, None], 1e-15)
    normal[normal_lengths < 1e-12] = (0, 1, 0)
    output = trimesh.Trimesh(
        vertices=welded[inverse], faces=faces, vertex_normals=normal[inverse],
        visual=mesh.visual.copy(), process=False,
    )
    displacement = np.linalg.norm(output.vertices - vertices, axis=1)
    report = {
        "vertices": len(vertices), "geometric_vertices": len(welded),
        "triangles_before": len(mesh.faces), "triangles_after": len(output.faces),
        "degenerate_triangles_removed": int((~valid).sum()),
        "max_displacement_percent_height": round(float(displacement.max() / height * 100), 5),
        "mean_displacement_percent_height": round(float(displacement.mean() / height * 100), 5),
        "uv_layout_preserved": bool(np.array_equal(output.visual.uv, mesh.visual.uv)),
        "welded_normal_seams": True,
    }
    output.metadata = {"refinement_version": VERSION, "quality": report}
    return output, report


def refine_texture(image):
    """Remove isolated bake specks without upscaling or erasing drawn features."""
    rgba = np.array(image.convert("RGBA"))
    rgb = np.ascontiguousarray(rgba[:, :, :3])
    median = cv2.medianBlur(rgb, 3)
    luma = rgb.astype(np.float32).mean(axis=2)
    median_luma = median.astype(np.float32).mean(axis=2)
    isolated = ((median_luma - luma) > 28) | ((luma - median_luma) > 38)
    cleaned = rgb.copy()
    cleaned[isolated] = median[isolated]
    filtered = cv2.bilateralFilter(cleaned, 5, 12, 2)
    # Retain some original fine detail; neither baked shadows nor dark outlines
    # are treated as height data or aggressively relit in texture space.
    rgba[:, :, :3] = np.clip(filtered.astype(np.float32) * 0.85 + rgb * 0.15, 0, 255).astype(np.uint8)
    return Image.fromarray(rgba)


def roughness_texture(image, character):
    rgb = np.asarray(image.convert("RGB"), dtype=np.float32) / 255
    luma = rgb @ np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)
    broad = cv2.GaussianBlur(luma, (0, 0), 2)
    if character in ("andy", "angus", "quokka"):
        base = {"andy": 0.86, "angus": 0.8, "quokka": 0.9}[character]
        roughness = base + (broad - 0.5) * 0.06
        roughness -= (1 - smoothstep(0.04, 0.17, broad)) * 0.13
    else:
        # Dark cloth/hair stays slightly rougher than exposed skin; variation
        # is deliberately subtle so painted creases don't become shiny grooves.
        roughness = 0.64 + (1 - smoothstep(0.13, 0.42, broad)) * 0.1
    packed = np.zeros_like(rgb, dtype=np.uint8)
    packed[:, :, 0] = 255
    packed[:, :, 1] = np.round(np.clip(roughness, 0.55, 0.94) * 255).astype(np.uint8)
    # glTF uses G for roughness and B for metallic. Skin/fur/cloth are dielectric.
    result = Image.fromarray(packed)
    # Roughness is low-frequency material information; a 1K map avoids paying
    # another 2K texture's bandwidth for imperceptible texel-level differences.
    if max(result.size) > 1024:
        result.thumbnail((1024, 1024), Image.Resampling.LANCZOS)
    return result


def refine_character(name, output_dir):
    source = ROOT / "models" / f"{name}_painted.glb"
    scene = trimesh.load_scene(source, process=False)
    reports = []
    for key, mesh in list(scene.geometry.items()):
        if not isinstance(mesh, trimesh.Trimesh):
            continue
        refined, report = refine_geometry(mesh)
        original_material = mesh.visual.material
        texture = getattr(original_material, "baseColorTexture", None)
        if texture is None:
            raise ValueError(f"{name}/{key}: missing painted albedo")
        albedo = refine_texture(texture)
        material = original_material.copy()
        material.name = f"{name}_refined"
        material.baseColorTexture = albedo
        material.metallicFactor = 0
        material.roughnessFactor = 1
        material.metallicRoughnessTexture = roughness_texture(albedo, name)
        refined.visual = trimesh.visual.TextureVisuals(uv=mesh.visual.uv.copy(), material=material)
        scene.geometry[key] = refined
        report["texture_resolution"] = list(albedo.size)
        report["roughness_resolution"] = list(material.metallicRoughnessTexture.size)
        report["texture_channels"] = ["cleaned_albedo", "roughness", "nonmetallic"]
        reports.append(report)
    output = output_dir / f"{name}_refined.glb"
    scene.metadata["refinement_version"] = VERSION
    payload = trimesh.exchange.gltf.export_glb(scene, include_normals=True)
    output.write_bytes(payload)
    result = {"source": source.name, "output": output.name, "bytes": len(payload), "meshes": reports}
    print(f"{name}: {len(payload) / 1024 / 1024:.1f} MiB; "
          f"max movement {max(r['max_displacement_percent_height'] for r in reports):.4f}% of height; "
          "UVs preserved, smooth seam normals, cleaned 2K albedo + roughness", flush=True)
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("characters", nargs="*", choices=CHARACTERS)
    parser.add_argument("--output-dir", type=Path, default=ROOT / "models")
    args = parser.parse_args()
    args.output_dir.mkdir(parents=True, exist_ok=True)
    requested = args.characters or CHARACTERS
    results = [refine_character(name, args.output_dir) for name in requested]
    report_path = args.output_dir / "model-quality-report.json"
    if len(requested) < len(CHARACTERS) and report_path.exists():
        previous = json.loads(report_path.read_text())
        updated = {item["output"]: item for item in previous.get("characters", [])}
        updated.update({item["output"]: item for item in results})
        results = list(updated.values())
    report = {"refinement_version": VERSION, "characters": results}
    report_path.write_text(json.dumps(report, indent=2) + "\n")


if __name__ == "__main__":
    main()
