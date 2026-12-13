import io
import unittest

import numpy as np
from PIL import Image
import trimesh

from tools.refine_models import refine_geometry, refine_texture, roughness_texture


def split_quad():
    # The shared diagonal has duplicated positions but intentionally different UVs.
    mesh = trimesh.Trimesh(
        vertices=[[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 0, 0], [1, 1, 0], [0, 1, 0]],
        faces=[[0, 1, 2], [3, 4, 5]], process=False,
    )
    mesh.visual = trimesh.visual.TextureVisuals(
        uv=np.array([[0, 0], [.4, 0], [.4, .4], [.6, .6], [1, 1], [.6, 1]]),
        material=trimesh.visual.material.PBRMaterial(baseColorTexture=Image.new("RGB", (16, 16), "tan")),
    )
    return mesh


class ModelRefinementTests(unittest.TestCase):
    def test_uv_seams_share_normals_without_welding_uvs(self):
        source = split_quad()
        source.vertex_normals = np.array([[0, 0, 1]] * 3 + [[0, 1, 0]] * 3)
        before = source.vertices.copy()
        refined, report = refine_geometry(source)
        np.testing.assert_array_equal(source.vertices, before)
        np.testing.assert_array_equal(refined.visual.uv, source.visual.uv)
        np.testing.assert_allclose(refined.vertex_normals[0], refined.vertex_normals[3])
        np.testing.assert_allclose(refined.vertex_normals[2], refined.vertex_normals[4])
        self.assertTrue(report["uv_layout_preserved"])
        self.assertEqual(len(refined.vertices), len(source.vertices))

    def test_refinement_has_a_hard_silhouette_displacement_budget(self):
        source = split_quad()
        refined, report = refine_geometry(source, iterations=20)
        displacement = np.linalg.norm(refined.vertices - source.vertices, axis=1)
        self.assertLessEqual(displacement.max(), .0015 + 1e-7)
        self.assertLessEqual(report["max_displacement_percent_height"], .15001)
        np.testing.assert_allclose(np.linalg.norm(refined.vertex_normals, axis=1), 1)

    def test_degenerate_faces_removed_without_reindexing_uvs(self):
        source = split_quad()
        source.faces = np.vstack([source.faces, [0, 0, 1]])
        refined, report = refine_geometry(source)
        self.assertEqual(report["degenerate_triangles_removed"], 1)
        self.assertEqual(len(refined.faces), 2)
        np.testing.assert_array_equal(refined.visual.uv, source.visual.uv)

    def test_glb_round_trip_preserves_repaired_normals_and_uvs(self):
        refined, _ = refine_geometry(split_quad())
        data = trimesh.exchange.gltf.export_glb(trimesh.Scene(refined), include_normals=True)
        loaded = trimesh.load(io.BytesIO(data), file_type="glb", force="mesh", process=False)
        np.testing.assert_allclose(loaded.vertex_normals, refined.vertex_normals, atol=1e-6)
        np.testing.assert_allclose(loaded.visual.uv, refined.visual.uv, atol=1e-6)

    def test_texture_cleanup_removes_isolated_specks_but_keeps_edges_and_alpha(self):
        pixels = np.full((64, 64, 4), [170, 140, 100, 200], dtype=np.uint8)
        pixels[30, 30, :3] = 0
        pixels[:, 45:, :3] = 20
        cleaned = np.asarray(refine_texture(Image.fromarray(pixels)))
        self.assertGreater(cleaned[30, 30, 0], 130)
        self.assertLess(cleaned[30, 50, 0], 25)
        np.testing.assert_array_equal(cleaned[:, :, 3], pixels[:, :, 3])

    def test_roughness_is_packed_in_correct_gltf_channels(self):
        image = Image.new("RGB", (16, 16), (140, 100, 60))
        for name in ("andy", "angus", "xiaonu", "gary", "quokka"):
            packed = np.asarray(roughness_texture(image, name))
            self.assertTrue(np.all(packed[:, :, 0] == 255))
            self.assertTrue(np.all(packed[:, :, 2] == 0))
            self.assertTrue(np.all((packed[:, :, 1] >= 140) & (packed[:, :, 1] <= 240)))


if __name__ == "__main__":
    unittest.main()
