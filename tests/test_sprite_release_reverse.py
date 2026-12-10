"""Pose release by reversing the entry clip: page contracts and the runtime switch."""
from pathlib import Path
import shutil
import subprocess

import pytest



def test_sprite_release_reverse_contracts():
    node = shutil.which("node")
    if not node:
        pytest.skip("Node.js is required for renderer contracts")
    root = Path(__file__).resolve().parents[1]
    completed = subprocess.run(
        [node, "--test", str(root / "tests/sprite_release_reverse.test.cjs")],
        cwd=root, capture_output=True, text=True, encoding="utf-8", timeout=30,
    )
    assert completed.returncode == 0, completed.stdout + completed.stderr


def test_reverse_release_is_an_off_by_default_experiment() -> None:
    from config.catalog import configuration_field

    assert configuration_field("RENDER_POSE_RELEASE_REVERSE")["default"] is False
