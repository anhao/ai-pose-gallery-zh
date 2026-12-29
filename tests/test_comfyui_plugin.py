# -*- coding: utf-8 -*-
"""Regression tests for comfyui_plugin (#73 strict ID lookup & #76 English prompts)."""

from __future__ import annotations

import json
import re
import unittest
from pathlib import Path

from comfyui_plugin.nodes import (
    NODE_CLASS_MAPPINGS,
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

    def test_korean_locale_covers_nodes_and_picker(self) -> None:
        root = Path(__file__).resolve().parent.parent
        defs = json.loads((root / "locales/ko/nodeDefs.json").read_text(encoding="utf-8"))
        main = json.loads((root / "locales/ko/main.json").read_text(encoding="utf-8"))
        self.assertEqual(set(defs), set(NODE_CLASS_MAPPINGS))
        for name, cls in NODE_CLASS_MAPPINGS.items():
            inputs = {key for group in cls.INPUT_TYPES().values() for key in group}
            self.assertEqual(set(defs[name]["inputs"]), inputs, name)
            self.assertEqual(len(defs[name]["outputs"]), len(cls.RETURN_NAMES), name)
            self.assertIn(cls.CATEGORY, main["nodeCategories"])

        web = root / "comfyui_plugin/web"
        js = (web / "extension.js").read_text(encoding="utf-8")
        ko = (web / "ko.js").read_text(encoding="utf-8")
        ko = json.loads(ko[ko.index("{") : ko.rindex("}") + 1])
        keys = set(re.findall(r'\btr\(\s*"([^"]+)"', js))
        keys |= set(re.findall(r'(?:label|shortLabel|primaryPlaceholder|secondaryPlaceholder): "([^"]+)"', js))
        self.assertEqual(keys, set(ko))


if __name__ == "__main__":
    unittest.main()
