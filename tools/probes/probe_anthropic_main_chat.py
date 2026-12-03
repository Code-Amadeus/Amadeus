"""Opt-in real-API check of the Anthropic (Claude) Main Chat provider.

Sends synthetic frames through the production query callbacks in server/app.py
(``_query_cooperative_chat`` and the Work planner's ``_query_cooperative_work``)
and llm.client.remote_llm_messages_query, the path a running backend takes, and
reports what the mocked CI tests cannot show: latency, thinking, stop reasons,
caching and JSON validity per effort level. config/README.md ("Re-running the
real-API check") describes the report, the command and the cost.

Without ``--live`` it answers with canned replies and costs nothing. ``--live``
spends Anthropic API credit. Only ANTHROPIC_API_KEY is read from
``--credentials-env``, and it stays out of the output and the report.
"""
from __future__ import annotations

import argparse
import ast
import asyncio
from collections import Counter
from datetime import datetime, timezone
import hashlib
import json
import logging
import math
import os
from pathlib import Path
import re
import subprocess
import sys
import threading
import time
from types import SimpleNamespace

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

# Synthetic user turns, written for this probe. The chat rollout mixes small
# talk with questions a model may judge hard enough to think about first.
CHAT_TURNS = (
    "红莉栖，早上好。今天实验室有什么安排？",
    "我昨晚又熬夜了，你会骂我吗？",
    "简单说说什么是时间膨胀。",
    "那如果我坐飞机绕地球一圈，会年轻多少？大概估算一下就行。",
    "你更喜欢喝咖啡还是红茶？",
    "帮我想一个周末去哪里玩的主意，不要太远。",
    "一个房间里有三个开关控制隔壁的三盏灯，只能进隔壁一次，怎么知道哪个开关对应哪盏灯？",
    "哈哈，你答得真快。那 2 的 10 次方减去 3 的 6 次方是多少？",
    "最近总是记不住单词，有什么科学的记忆方法？",
    "间隔重复具体怎么安排复习时间？给我一个一周的例子。",
    "你觉得人工智能会有意识吗？",
    "那你自己呢？你觉得你在思考吗？",
    "讲一个和科学家有关的冷笑话。",
    "一个数列 1, 1, 2, 3, 5, 8，下一个数是什么，为什么？",
    "如果要在三天内准备一场十分钟的学术报告，你会怎么分配时间？",
    "我有点紧张，给我一点鼓励吧。",
    "解释一下为什么天空是蓝色的，但夕阳是红色的。",
    "有 12 个球，其中一个比其他的重，用天平最少称几次一定能找出来？",
    "好吧，我服了。今天就聊到这里？",
    "晚安，红莉栖。",
)

# Planner-off role turns: the role replies in coordination JSON on every turn.
JSON_TURNS = (
    "红莉栖，你好，今天心情怎么样？",
    "帮我写一个简单的番茄钟网页，放在一个新项目里。",
    "番茄钟的原理是什么？为什么是 25 分钟？",
    "顺便把那个网页的背景改成深色。",
    "你能推荐三本入门物理的书吗？",
    "查一下明天东京的天气。",
    "随便聊聊，你最近在研究什么？",
    "谢谢，先这样吧。",
)

# Work planner decision queries: what the role routed to Work, as the planner
# receives it. Several are not Work, so an empty decision list is valid too.
PLANNER_REQUESTS = (
    "帮我写一个简单的番茄钟网页，放在一个新项目里。",
    "做一个记账用的命令行小工具，用 Python。",
    "把刚才那个网页的按钮改成蓝色。",
    "整理一下项目里的 README，把安装步骤写清楚。",
    "写一个脚本，把文件夹里的图片按拍摄日期重命名。",
    "你觉得番茄钟网页加个音效好不好？",
    "继续刚才的任务。",
    "新建一个网页小游戏：接住掉下来的苹果，用方向键控制。",
)
PLANNER_HISTORY = (
    {"role": "user", "content": "我想提高一点学习效率。"},
    {"role": "assistant", "content": "そうね、まずは時間の区切り方から見直してみましょう。"},
)

ALLOWED_REQUEST_KEYS = frozenset({"model", "system", "messages", "max_tokens", "output_config", "timeout"})
LATENCY = re.compile(r"\[MODEL-LATENCY\] stage=(\w+) .* ms=([0-9.]+)")
_current = threading.local()


def digest(value):
    return hashlib.sha256(json.dumps(value, ensure_ascii=False, sort_keys=True).encode()).hexdigest()


def nearest_rank(values, quantile):
    """Nearest-rank percentile; None when there are no values."""
    ordered = sorted(values)
    if not ordered:
        return None
    return ordered[max(0, math.ceil(quantile * len(ordered)) - 1)]


def production_callback(name, transport):
    """Execute a nested production query callback from server/app.py unchanged."""
    from config import settings

    path = ROOT / "server/app.py"
    tree = ast.parse(path.read_text(encoding="utf-8"))
    definition = next(node for node in ast.walk(tree)
        if isinstance(node, ast.AsyncFunctionDef) and node.name == name)
    scope = {"json": json, "asyncio": asyncio, "settings": settings,
        "_llm_client_mod": SimpleNamespace(remote_llm_messages_query=transport)}
    exec(compile(ast.Module(body=[definition], type_ignores=[]), str(path), "exec"), scope)
    return scope[name]


class LatencyLog(logging.Handler):
    """Read the two production [MODEL-LATENCY] lines into the current row."""

    def emit(self, record):
        row = getattr(_current, "row", None)
        match = LATENCY.search(record.getMessage())
        if row is not None and match:
            row.setdefault("latency_ms", {})[match.group(1)] = float(match.group(2))


class ObservedStream:
    def __init__(self, stream, row, started):
        self.stream, self.row, self.started = stream, row, started
        self.row["blocks"] = []

    def __iter__(self):
        return self

    def __next__(self):
        event = next(self.stream)
        if event.type == "content_block_start":
            self.row["blocks"].append([event.content_block.type,
                round((time.perf_counter() - self.started) * 1000, 1)])
        return event

    def close(self):
        self.stream.close()


class ObservedMessages:
    """Record the request shape and the content block order; change nothing."""

    def __init__(self, messages):
        self.messages = messages

    def create(self, **request):
        row = _current.row
        row["request_keys"] = sorted(key for key in request if key != "stream")
        row["effort"] = request["output_config"]["effort"]
        row["max_tokens"] = request["max_tokens"]
        started = time.perf_counter()
        result = self.messages.create(**request)
        if request.get("stream"):
            return ObservedStream(result, row, started)
        row["blocks"] = [[block.type, None] for block in result.content]
        return result


class BudgetExhausted(Exception):
    """The --max-requests cap stopped the run before this request was sent."""


class Budget:
    def __init__(self, limit):
        self.limit, self.used, self.exhausted = limit, 0, False

    def take(self):
        if self.used >= self.limit:
            # Kept as a flag too: the production planner owner turns a failed
            # query into an "unavailable" plan, so the exception never reaches
            # the planner arm.
            self.exhausted = True
            raise BudgetExhausted(f"request budget exhausted (--max-requests {self.limit})")
        self.used += 1


def canned_reply(kind, json_output):
    if kind == "planner":
        return json.dumps({"decisions": []})
    say = "そうね、[EMO thinking] 順番に考えてみましょう。"
    return json.dumps({"action": None, "say": say}, ensure_ascii=False) if json_output else say


def make_transport(live, kind, row, budget, client):
    def transport(messages, **kwargs):
        _current.row = row
        row["json_output"] = bool(kwargs.get("json_output"))
        row["temperature_passed"] = kwargs.get("temperature")
        row["streaming"] = kwargs.get("on_text") is not None
        row["messages_sha256"] = digest(messages)
        try:
            budget.take()
            if not live:
                text = canned_reply(kind, row["json_output"])
                if kwargs.get("on_text") is not None:
                    kwargs["on_text"](text)
                return text
            return live_query(messages, kwargs)
        finally:
            _current.row = None

    def live_query(messages, kwargs):
        def observe_usage(event):
            if event.get("kind") == "usage":
                row["usage"] = event["usage"]

        def observe_response(native):
            row["stop_reason"] = native.get("finish_reason")
            row["response_model"] = native.get("response_model")

        return client.remote_llm_messages_query(messages, **kwargs,
            usage_observer=observe_usage, response_observer=observe_response)
    return transport


def thought_first(row):
    blocks = row.get("blocks") or []
    return bool(blocks) and blocks[0][0] in ("thinking", "redacted_thinking")


def parse_role_reply(raw, planner_on):
    """The production parse the cooperative loop applies to a user-turn reply."""
    from server.cooperative_delivery import (
        DelegateRoleDecoder, load_consistent_json, normalize_coordination_root,
    )

    if planner_on and not raw.lstrip().startswith("{"):
        decoder = DelegateRoleDecoder()
        decoder.feed(raw)
        decoded = decoder.value()
    else:
        decoded = load_consistent_json(raw)
    return normalize_coordination_root(decoded)


async def role_arm(report, save, *, effort, planner_on, turns, budget, client, live):
    from dataclasses import replace
    from unittest.mock import patch
    from agent_host.provider_catalog import PI_MANIFEST
    from agent_host.provider_roles import work_context_requirements, work_provider_roles
    from agent_host.provider_runtime import ProviderRuntime
    from core.chat_history_projection import project_completed_role_history
    from core.session_manager import ConversationHistory
    from llm.prompts import get_system_prompt
    from server import cooperative_chat_ingress as ingress
    from server.cooperative_provider_loop import CooperativeProviderLoop

    class Captured(Exception):
        def __init__(self, messages, json_output):
            self.messages, self.json_output = messages, json_output

    async def capture(messages, *, visual_context=None, on_text=None, json_output=None):
        raise Captured(messages, json_output)

    def forbid(*_args, **_kwargs):
        raise AssertionError("provider execution forbidden in this probe")

    class InertRuntime(ProviderRuntime):
        """The default install's Work Provider is known; nothing is started."""

        def provider_manifests(self):
            return (PI_MANIFEST,)

        def get_manifest(self, provider):
            return PI_MANIFEST if provider == PI_MANIFEST.provider_id else None

    def projected_history(history, turn_id):
        # The ingress projection, with only its Session source replaced.
        snapshot = ConversationHistory(character_id="kurisu")
        snapshot.dialog = [dict(row) for row in history]
        source = SimpleNamespace(get_current_session_id=lambda: "anthropic-probe",
            conversation_history=snapshot)
        with patch.object(ingress, "sm", source):
            return ingress._shared_role_history("anthropic-probe", turn_id)

    arm = {"kind": "chat" if planner_on else "json_role", "effort": effort,
        "planner": planner_on, "rows": []}
    report["arms"].append(arm)
    client.ANTHROPIC_EFFORT = effort
    runtime = InertRuntime()
    # The same requirements the backend derives at startup, read-only for the
    # role loop as in the Chat ingress.
    requirements = work_context_requirements(runtime, roles=work_provider_roles(),
        primary_policy={}, additional_policies={})
    loop = CooperativeProviderLoop(runtime, capture, forbid, provider=PI_MANIFEST.provider_id,
        context_requirements={provider: replace(value, workspace_access="read")
            if value.workspace_access == "write" else value for provider, value in requirements.items()},
        persona=get_system_prompt("base"), owns_runtime=False, work_proposals_only=planner_on)
    history = []
    try:
        for index, text in enumerate(turns):
            event = {"source": "user", "text": text, "turn_id": f"anthropic-{arm['kind']}-{effort}-{index}"}
            try:
                await loop._decide(event, turn_history=projected_history(history, event["turn_id"]))
            except Captured as captured:
                messages, json_output = captured.messages, captured.json_output
            else:
                raise AssertionError("production message capture was not reached")
            frame = json.loads(messages[-1]["content"])
            row = {"turn": index, "user": text, "system_sha256": digest(messages[0]["content"]),
                "delegate_providers": frame.get("available_delegate_providers")}
            arm["rows"].append(row)
            delivered = []

            async def on_text(delta):
                delivered.append(delta)

            query = production_callback("_query_cooperative_chat",
                make_transport(live, "role", row, budget, client))
            started = time.perf_counter()
            try:
                raw = await query(messages, json_output=json_output, on_text=on_text)
                row["raw"] = raw
                row["streamed_equals_reply"] = "".join(delivered) == raw
                try:
                    value = parse_role_reply(raw, planner_on)
                    row["parse"] = "ok"
                    say = project_completed_role_history(str(value.get("say") or ""))
                except (TypeError, ValueError) as exc:
                    row["parse"] = type(exc).__name__
                    say = ""
                if say:
                    history.extend([{"role": "user", "content": text},
                        {"role": "assistant", "content": say}])
            except BudgetExhausted:
                arm["rows"].remove(row)  # never sent: out of every statistic
                raise
            except Exception as exc:  # recorded, never retried
                row["error"] = type(exc).__name__
                row["error_detail"] = str(exc)[:200]
                stop_reason = getattr(exc, "stop_reason", None)
                if stop_reason:
                    row["stop_reason"] = stop_reason
            row["elapsed_ms"] = round((time.perf_counter() - started) * 1000, 1)
            save()
            print(json.dumps({"arm": arm["kind"], "effort": effort, "turn": index,
                "first_text_ms": (row.get("latency_ms") or {}).get("first_text"),
                "thought_first": thought_first(row), "stop": row.get("stop_reason"),
                "parse": row.get("parse"), "error": row.get("error")}, ensure_ascii=False), flush=True)
    finally:
        await loop.close()


async def planner_arm(report, save, *, effort, budget, client, live):
    from server.work_planner import RuntimeWorkPlanner

    class SyntheticCoordinator:
        """One synthetic Project and one finished WorkItem in this Session."""

        def workspace_routing_context(self, limit=200):
            return {"candidates": [{"projectId": "project-study", "projectName": "Study tools"}],
                "candidatesComplete": True, "candidateCount": 1, "focus": {}}

        def conversation_binding(self, _session_id):
            return {}

        def conversation_work_items_for_resolution(self, _session_id, limit=200):
            return {"complete": True, "items": [{"work_item_id": "work-timer",
                "project_id": "project-study", "title": "番茄钟网页", "state": "open",
                "execution": "succeeded", "goal": "做一个简单的番茄钟网页",
                "source_user_text": "帮我写一个简单的番茄钟网页", "files": ["index.html"]}]}

        def project_work_items_for_resolution(self, session_id, _project_id, limit=200):
            return self.conversation_work_items_for_resolution(session_id, limit)

    arm = {"kind": "planner", "effort": effort, "rows": []}
    report["arms"].append(arm)
    client.ANTHROPIC_EFFORT = effort
    prior = [dict(row) for row in PLANNER_HISTORY]
    for index, text in enumerate(PLANNER_REQUESTS):
        request = {"request": index, "user": text, "calls": []}
        arm["rows"].append(request)

        async def query(messages):
            row = {}
            request["calls"].append(row)
            work_query = production_callback("_query_cooperative_work",
                make_transport(live, "planner", row, budget, client))
            started = time.perf_counter()
            try:
                raw = await work_query(messages)
            except BudgetExhausted:
                request["calls"].remove(row)  # never sent: out of every statistic
                raise
            except Exception as exc:
                row["error"] = type(exc).__name__
                row["error_detail"] = str(exc)[:200]
                if getattr(exc, "stop_reason", None):
                    row["stop_reason"] = exc.stop_reason
                raise
            finally:
                row["elapsed_ms"] = round((time.perf_counter() - started) * 1000, 1)
            row["raw"] = raw
            try:
                row["json"] = "ok" if isinstance(json.loads(raw), dict) else "not_object"
            except ValueError:
                row["json"] = "invalid"
            return raw

        ingress = SimpleNamespace(session_id="anthropic-probe", loop=SimpleNamespace(
            prior_messages=lambda _turn_id: prior, context_requirements={"pi": {}},
            bound_context_id=None))
        planner = RuntimeWorkPlanner(coordinator=SyntheticCoordinator(), query=query, provider="pi")
        plan = await planner(ingress, f"anthropic-planner-{effort}-{index}",
            {"source_user_text": text}, None)
        if budget.exhausted:
            # The plan reflects the cap, not the model; any calls already sent
            # stay in the statistics.
            if not request["calls"]:
                arm["rows"].remove(request)
            save()
            raise BudgetExhausted(f"request budget exhausted (--max-requests {budget.limit})")
        request.update(status=plan.status, reason=str(plan.reason or "")[:200],
            operations=len(plan.operations))
        save()
        print(json.dumps({"arm": "planner", "effort": effort, "request": index,
            "status": plan.status, "calls": len(request["calls"]),
            "json": [row.get("json") for row in request["calls"]]}, ensure_ascii=False), flush=True)


def summarize(report, prices):
    totals = Counter()
    summary = []
    for arm in report["arms"]:
        rows = arm["rows"] if arm["kind"] != "planner" else [
            call for request in arm["rows"] for call in request["calls"]]
        # A streamed turn that never produced text counts at its full duration,
        # so a turn that thinks until it fails stays in the tail.
        first = [row["latency_ms"]["first_text"] if "first_text" in row.get("latency_ms", {})
            else row["elapsed_ms"] for row in rows if row.get("streaming") and "elapsed_ms" in row]
        for row in rows:
            for key, value in (row.get("usage") or {}).items():
                if isinstance(value, int):
                    totals[key] += value
        entry = {"kind": arm["kind"], "effort": arm["effort"], "requests": len(rows),
            "stop_reasons": dict(Counter(str(row.get("stop_reason")) for row in rows)),
            "errors": dict(Counter(row["error"] for row in rows if "error" in row)),
            "thought": sum(any(block[0] in ("thinking", "redacted_thinking") for block in row.get("blocks") or [])
                for row in rows),
            "thought_first": sum(thought_first(row) for row in rows),
            "first_text_ms_p50": nearest_rank(first, 0.5), "first_text_ms_p90": nearest_rank(first, 0.9),
            "first_text_ms_max": max(first) if first else None,
            "no_text_turns": sum(bool(row.get("streaming")) and "first_text" not in row.get("latency_ms", {})
                for row in rows),
            "output_tokens_max": max((row.get("usage") or {}).get("output_tokens") or 0 for row in rows) if rows else 0,
            "cache_read_requests": sum(bool((row.get("usage") or {}).get("cached_input_tokens")) for row in rows),
            "request_shape_minimal": all(set(row.get("request_keys", ALLOWED_REQUEST_KEYS)) <= ALLOWED_REQUEST_KEYS
                for row in rows)}
        if arm["kind"] == "planner":
            entry["invalid_json"] = sum(row.get("json") not in (None, "ok") for row in rows)
            entry["plan_status"] = dict(Counter(request["status"] for request in arm["rows"]
                if "status" in request))
        else:
            entry["parse_failures"] = sum(row.get("parse") not in (None, "ok") for row in rows)
        summary.append(entry)
    cached = totals["cached_input_tokens"]
    uncached_and_writes = totals["input_tokens"] - cached
    report["token_totals"] = dict(totals)
    # Upper bound: cache writes are not split out of the neutral record, so all
    # non-read input is priced at the cache-write rate.
    report["estimated_cost_usd_upper_bound"] = round(
        uncached_and_writes * prices["cache_write"] / 1e6 + cached * prices["cache_read"] / 1e6
        + totals["output_tokens"] * prices["output"] / 1e6, 4)
    report["summary"] = summary


async def evaluate(args):
    from dotenv import dotenv_values

    key = dotenv_values(args.credentials_env).get("ANTHROPIC_API_KEY") if args.credentials_env else None
    if key and not os.environ.get("ANTHROPIC_API_KEY"):
        os.environ["ANTHROPIC_API_KEY"] = str(key)
    if args.live and not os.environ.get("ANTHROPIC_API_KEY"):
        raise SystemExit("ANTHROPIC_API_KEY is not set (pass --credentials-env or set it in the environment)")
    # Built-in persona and production defaults; nothing from a user Session.
    os.environ.update({"LLM_PROVIDER": "anthropic", "ANTHROPIC_MODEL_NAME": args.model,
        "ANTHROPIC_BASE_URL": "", "TTS_BACKEND": "disabled", "AMADEUS_E2E_NO_TTS": "1",
        "TTS_DEVICE": "cpu", "TTS_OUTPUT_LANGUAGE": "日文", "RAG_ENABLED": "false",
        "AMADEUS_CHARACTER_ID": "kurisu", "AMADEUS_MAIN_CHAT_CHARACTER_PROMPT_JA": ""})
    from config import settings
    from llm import client

    logging.getLogger().setLevel(logging.WARNING)
    client_logger = logging.getLogger(client.__name__)
    client_logger.setLevel(logging.INFO)
    client_logger.addHandler(LatencyLog())
    client_logger.propagate = False
    client.configure(llm_provider="anthropic")
    connection = None
    if args.live:
        connection = client.init_llm_client()
        client.anthropic_client = SimpleNamespace(messages=ObservedMessages(connection.messages))
    budget = Budget(args.max_requests)
    report = {"schema": "amadeus.anthropic-main-chat-probe.v1", "live": args.live,
        "started_at_utc": datetime.now(timezone.utc).isoformat(),
        "base_commit": subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True).strip(),
        "probe_sha256": hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
        "model": args.model, "efforts": args.efforts, "json_efforts": args.json_efforts,
        "planner_efforts": args.planner_efforts,
        "main_chat_max_tokens": settings.COOPERATIVE_CHAT_QUERY_MAX_TOKENS,
        "planner_max_tokens": settings.CONTROL_DECISION_MAX_TOKENS,
        "fixture_sha256": digest([CHAT_TURNS, JSON_TURNS, PLANNER_REQUESTS, PLANNER_HISTORY]),
        "arms": [], "status": "running"}
    args.output.parent.mkdir(parents=True, exist_ok=True)

    def save():
        args.output.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    try:
        for effort in args.efforts:
            await role_arm(report, save, effort=effort, planner_on=True,
                turns=CHAT_TURNS[:args.chat_turns], budget=budget, client=client, live=args.live)
        for effort in args.json_efforts:
            await role_arm(report, save, effort=effort, planner_on=False,
                turns=JSON_TURNS[:args.json_turns], budget=budget, client=client, live=args.live)
        for effort in args.planner_efforts:
            await planner_arm(report, save, effort=effort, budget=budget, client=client, live=args.live)
        report["status"] = "complete"
    except BudgetExhausted as exc:
        report["status"] = f"stopped: {exc}"
    finally:
        report["requests"] = budget.used
        summarize(report, {"output": args.price_output, "cache_write": args.price_cache_write,
            "cache_read": args.price_cache_read})
        save()
        if connection is not None:
            connection.close()
    print(json.dumps({"status": report["status"], "requests": report["requests"],
        "token_totals": report["token_totals"],
        "estimated_cost_usd_upper_bound": report["estimated_cost_usd_upper_bound"],
        "summary": report["summary"]}, ensure_ascii=False, indent=2))
    return 0 if report["status"] == "complete" else 1


def main():
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    efforts = ("low", "medium", "high", "xhigh", "max")
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--live", action="store_true", help="send real requests (spends API credit)")
    parser.add_argument("--credentials-env", type=Path, help="dotenv file to read ANTHROPIC_API_KEY from")
    parser.add_argument("--output", type=Path, required=True, help="JSON report path")
    parser.add_argument("--model", default="claude-sonnet-5-5")
    parser.add_argument("--efforts", nargs="*", choices=efforts, default=["low", "medium"],
        help="effort levels for the Main Chat rollout (planner on, the default mode)")
    parser.add_argument("--chat-turns", type=int, default=len(CHAT_TURNS), choices=range(1, len(CHAT_TURNS) + 1))
    parser.add_argument("--json-efforts", nargs="*", choices=efforts, default=["low"],
        help="effort levels for planner-off role turns (JSON replies)")
    parser.add_argument("--json-turns", type=int, default=len(JSON_TURNS), choices=range(1, len(JSON_TURNS) + 1))
    parser.add_argument("--planner-efforts", nargs="*", choices=efforts, default=["low"],
        help="effort levels for the Work planner decision query")
    parser.add_argument("--max-requests", type=int, default=100, help="stop after this many model requests")
    # Claude Sonnet 5.5 list prices per million tokens (2026-11); used only for
    # the cost estimate in the report.
    parser.add_argument("--price-output", type=float, default=10.0)
    parser.add_argument("--price-cache-write", type=float, default=2.5)
    parser.add_argument("--price-cache-read", type=float, default=0.1)
    return asyncio.run(evaluate(parser.parse_args()))


if __name__ == "__main__":
    raise SystemExit(main())
