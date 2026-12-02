"""The real-API Anthropic probe stays runnable offline, so CI catches wiring rot."""

import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def test_probe_without_live_drives_the_production_callbacks_and_sends_nothing(tmp_path):
    output = tmp_path / "probe.json"
    env_file = tmp_path / "credentials.env"
    env_file.write_text("ANTHROPIC_API_KEY=synthetic-secret\n", encoding="utf-8")
    result = subprocess.run(
        [sys.executable, "-X", "utf8", "tools/probes/probe_anthropic_main_chat.py",
         "--credentials-env", str(env_file), "--output", str(output),
         "--efforts", "low", "--chat-turns", "2", "--json-turns", "2"],
        cwd=ROOT, capture_output=True, text=True, encoding="utf-8", timeout=240)
    assert result.returncode == 0, result.stderr[-2000:]
    report = json.loads(output.read_text(encoding="utf-8"))
    assert report["live"] is False and report["status"] == "complete"
    by_kind = {entry["kind"]: entry for entry in report["summary"]}
    # Planner on: the inline role reply; planner off: a JSON reply. Both pass
    # the production parser, and the planner's decision query requests JSON.
    chat_rows = report["arms"][0]["rows"]
    json_rows = report["arms"][1]["rows"]
    assert [row["json_output"] for row in chat_rows] == [False, False]
    assert [row["json_output"] for row in json_rows] == [True, True]
    # Frames name the default install's Work Provider, as the backend's do.
    assert all(row["delegate_providers"] == ["pi"] for row in chat_rows + json_rows)
    assert by_kind["chat"]["parse_failures"] == by_kind["json_role"]["parse_failures"] == 0
    planner_calls = [call for request in report["arms"][2]["rows"] for call in request["calls"]]
    assert planner_calls and all(call["json_output"] for call in planner_calls)
    assert by_kind["planner"]["invalid_json"] == 0
    assert by_kind["planner"]["plan_status"] == {"ok": 8}
    assert "synthetic-secret" not in output.read_text(encoding="utf-8")
    assert "synthetic-secret" not in result.stdout + result.stderr
