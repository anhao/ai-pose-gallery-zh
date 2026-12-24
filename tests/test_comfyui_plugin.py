# -*- coding: utf-8 -*-
"""Regression tests for comfyui_plugin (#73 strict ID lookup & #76 English prompts)."""

from __future__ import annotations

import re
import unittest

from comfyui_plugin.nodes import (
    _build_costume_prompts,
    _build_portrait_prompts,
    _build_pose_prompts,
)
from comfyui_plugin.routes import find_item, load_library

CJK_RE = re.compile(r"[\u4e00-\u9fff]")


class ComfyUIPluginTests(unittest.TestCase):
    def test_find_item_raises_on_unknown_or_empty_id(self) -> None:
        """Issue #73: unknown/empty IDs must fail explicitly instead of silently returning items[0]."""
        for lib in ("pose", "costume", "portrait"):
            for bad_id in ("", "   ", "does_not_exist_12345"):
                with self.assertRaises(ValueError, msg=f"{lib} should reject {bad_id!r}"):
                    find_item(lib, bad_id)

        # Valid IDs still resolve cleanly
        self.assertEqual(find_item("pose", "full_single_P001_front")["id"], "full_single_P001_front")
        self.assertEqual(find_item("costume", "SPR-0001")["id"], "SPR-0001")
        self.assertEqual(find_item("portrait", "f71f980dde3")["id"], "f71f980dde3")

    def test_english_prompts_contain_zero_cjk_across_all_libraries(self) -> None:
        """Issue #76: English prompt outputs must contain zero Chinese characters across all items."""
        poses = load_library("pose")
        self.assertGreater(len(poses), 1000)
        for item in poses:
            zh, en = _build_pose_prompts(item)
            self.assertTrue(zh)
            self.assertTrue(en)
            self.assertIsNone(
                CJK_RE.search(en),
                f"Pose {item['id']} EN prompt leaked CJK: {en!r}",
            )

        portraits = load_library("portrait")
        self.assertGreater(len(portraits), 1000)
        for item in portraits:
            zh, en = _build_portrait_prompts(item)
            self.assertTrue(zh)
            self.assertTrue(en)
            self.assertIsNone(
                CJK_RE.search(en),
                f"Portrait {item['id']} EN prompt leaked CJK: {en!r}",
            )

        costumes = load_library("costume")
        self.assertGreater(len(costumes), 3000)
        for item in costumes:
            zh, en = _build_costume_prompts(item)
            self.assertTrue(zh)
            self.assertTrue(en)
            self.assertIsNone(
                CJK_RE.search(en),
                f"Costume {item['id']} EN prompt leaked CJK: {en!r}",
            )


if __name__ == "__main__":
    unittest.main()
