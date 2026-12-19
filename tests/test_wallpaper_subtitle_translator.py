"""Subtitle client startup must not occupy the shared audio event loop."""
import asyncio
import threading
from contextlib import asynccontextmanager
from types import SimpleNamespace

import httpx
import openai
import pytest

from config.catalog import read_catalog_value
from config.environment import EnvironmentReader
from server import wallpaper_subtitle_translator as translator

_EFFORT_KEY = "AMADEUS_SUBTITLE_TRANSLATE_REASONING_EFFORT"


@pytest.fixture(autouse=True)
def isolated_clients(monkeypatch):
    monkeypatch.setattr(translator.settings, _EFFORT_KEY, read_catalog_value(EnvironmentReader({}), _EFFORT_KEY))
    monkeypatch.setattr(translator, "_CLIENTS", {})
    monkeypatch.setattr(translator.settings, "DEEPSEEK_API_KEY", "synthetic-key")
    monkeypatch.setattr(translator.settings, "OPENAI_API_KEY", "synthetic-key")
    monkeypatch.setattr(translator.settings, "GEMINI_API_KEY", "synthetic-key")
    monkeypatch.setattr(translator.presentation_runtime, "_subtitle_translation_language", "zh-CN")


def config(provider):
    return translator.SubtitleTranslatorConfig(
        provider=provider, model="synthetic-model", base_url="https://example.invalid/v1",
        timeout_s=3, max_tokens=80)


@pytest.mark.parametrize("provider", ["deepseek", "openai"])
async def test_cold_subtitles_leave_audio_runnable_and_share_one_concurrent_client(monkeypatch, provider):
    if provider == "deepseek":
        monkeypatch.setattr(translator.settings, _EFFORT_KEY, "high")
    loop = asyncio.get_running_loop()
    loop_thread = threading.get_ident()
    initializing = asyncio.Event()
    release_initialization = threading.Event()
    concurrent_requests = threading.Barrier(2)
    http_clients, sdk_clients, requests = [], [], []
    requests_lock = threading.Lock()

    def http_client(**_kwargs):
        assert threading.get_ident() != loop_thread
        client = object()
        http_clients.append(client)
        loop.call_soon_threadsafe(initializing.set)
        assert release_initialization.wait(3), "audio loop did not release initialization"
        return client

    def create(**kwargs):
        assert threading.get_ident() != loop_thread
        with requests_lock:
            requests.append(kwargs)
            index = len(requests)
        if index <= 2:
            # Client ownership must not serialize the actual provider requests.
            concurrent_requests.wait(timeout=3)
        return SimpleNamespace(choices=[SimpleNamespace(
            message=SimpleNamespace(content="翻译结果"))])

    def sdk_client(**kwargs):
        sdk_clients.append(kwargs)
        return SimpleNamespace(chat=SimpleNamespace(completions=SimpleNamespace(create=create)))

    monkeypatch.setattr(httpx, "Client", http_client)
    monkeypatch.setattr(openai, "OpenAI", sdk_client)
    pending = [asyncio.create_task(translator._translate_openai_compatible(text, config(provider)))
        for text in ("一。", "二。")]
    try:
        await asyncio.wait_for(initializing.wait(), 1)
        audio_queue = asyncio.Queue()

        async def ready_audio():
            await audio_queue.put("first audio")

        await asyncio.create_task(ready_audio())
        assert audio_queue.get_nowait() == "first audio"
        assert all(not task.done() for task in pending)
        release_initialization.set()
        assert await asyncio.gather(*pending) == ["翻译结果", "翻译结果"]
        assert await translator._translate_openai_compatible("三。", config(provider)) == "翻译结果"
        assert len(http_clients) == len(sdk_clients) == 1
        assert sdk_clients[0]["http_client"] is http_clients[0]
        assert len(requests) == 3
        for request in requests:
            assert request["model"] == "synthetic-model"
            assert request["timeout"] == 3 and request["stream"] is False
            if provider == "openai":
                assert request["max_completion_tokens"] == 80
                assert "reasoning_effort" not in request
            else:
                assert "reasoning_effort" not in request
                assert request["temperature"] == 0.1
                assert request["max_tokens"] == 80
                assert request["extra_body"] == {"thinking":{"type":"disabled"}}
    finally:
        release_initialization.set()
        await asyncio.gather(*pending, return_exceptions=True)


async def test_failed_initialization_does_not_poison_client_cache(monkeypatch):
    attempts = []
    http_client = object()

    def construct(**_kwargs):
        attempts.append(True)
        if len(attempts) == 1:
            raise RuntimeError("synthetic client initialization failure")
        return http_client

    client = SimpleNamespace(chat=SimpleNamespace(completions=SimpleNamespace(
        create=lambda **_:SimpleNamespace(choices=[SimpleNamespace(
            message=SimpleNamespace(content="翻译结果"))]))))
    monkeypatch.setattr(httpx, "Client", construct)
    monkeypatch.setattr(openai, "OpenAI", lambda **_:client)
    with pytest.raises(RuntimeError, match="synthetic client initialization failure"):
        await translator._translate_openai_compatible("一。", config("deepseek"))
    assert translator._CLIENTS == {}
    assert await translator._translate_openai_compatible("二。", config("deepseek")) == "翻译结果"
    assert translator._CLIENTS == {("deepseek", "https://example.invalid/v1"):client}
    assert len(attempts) == 2


@pytest.mark.parametrize("provider", ["deepseek", "openai", "gemini"])
@pytest.mark.parametrize("language,label,raw,expected", [
    ("zh-CN", "Simplified Chinese", "翻译：准备好了。", "准备好了。"),
    ("en-US", "English", "English: Ready.", "Ready."),
])
async def test_selected_language_reaches_each_provider_and_accepts_its_output(
        monkeypatch, provider, language, label, raw, expected):
    requests = []
    monkeypatch.setenv("AMADEUS_SUBTITLE_TRANSLATE_PROVIDER", provider)
    monkeypatch.setattr(translator.settings, _EFFORT_KEY, "high")
    monkeypatch.setenv("AMADEUS_SUBTITLE_TRANSLATE_MAX_TOKENS", "180")
    monkeypatch.setattr(translator.presentation_runtime, "_subtitle_translation_language", language)

    def create(**kwargs):
        requests.append(kwargs["messages"][0]["content"])
        return SimpleNamespace(choices=[SimpleNamespace(message=SimpleNamespace(content=raw))])

    client = SimpleNamespace(chat=SimpleNamespace(completions=SimpleNamespace(create=create)))
    monkeypatch.setattr(translator, "_get_openai_client", lambda *_: client)

    async def response_json():
        return {"candidates": [{"content": {"parts": [{"text": raw}]}}]}

    @asynccontextmanager
    async def post(_url, *, json, **_kwargs):
        assert json["generationConfig"] == {"temperature": 0.1, "maxOutputTokens": 180}
        requests.append(json["contents"][0]["parts"][0]["text"])
        yield SimpleNamespace(status=200, json=response_json)

    @asynccontextmanager
    async def session():
        yield SimpleNamespace(post=post)

    monkeypatch.setattr(translator.aiohttp, "ClientSession", session)
    assert await translator.translate_presentation_subtitle("準備できたわ。") == expected
    assert len(requests) == 1
    assert label in requests[0]
    assert ("English" if language == "zh-CN" else "Simplified Chinese") not in requests[0]
    assert translator.get_translation_runtime_info()["target_language"] == language


@pytest.mark.parametrize("language,valid,invalid", [
    ("zh-CN", "嗯。", "OK."),
    ("en-US", "OK.", "準備できたわ。"),
])
def test_output_validation_follows_target_script(language, valid, invalid):
    assert translator._looks_like_valid_translation(valid, language)
    assert not translator._looks_like_valid_translation(invalid, language)
    assert not translator._looks_like_valid_translation("...", language)
    assert not translator._looks_like_valid_translation("", language)


async def test_pending_request_keeps_its_language_snapshot(monkeypatch):
    started, release = asyncio.Event(), asyncio.Event()
    monkeypatch.setattr(translator.presentation_runtime, "_subtitle_translation_language", "en-US")

    async def translate(_text, config):
        assert config.target_language == "en-US"
        started.set()
        await release.wait()
        return "Ready."

    monkeypatch.setattr(translator, "_translate_with_config", translate)
    task = asyncio.create_task(translator.translate_presentation_subtitle("準備できたわ。"))
    await started.wait()
    monkeypatch.setattr(translator.presentation_runtime, "_subtitle_translation_language", "zh-CN")
    release.set()
    assert await task == "Ready."


@pytest.mark.parametrize("effort,expected", [
    (None, None), ("", None), ("   ", None), ("invalid", None),
    ("low", "low"), (" LOW ", "low"),
    ("none", "none"), ("omit", None), ("minimal", "minimal"),
    ("medium", "medium"), ("high", "high"), ("xhigh", "xhigh"), (" OMIT ", None),
])
async def test_subtitle_reasoning_effort_is_independent_of_chat(monkeypatch, effort, expected):
    monkeypatch.setenv("AMADEUS_SUBTITLE_TRANSLATE_PROVIDER", "openai")
    monkeypatch.setattr(translator.settings, "OPENAI_REASONING_EFFORT", "high")
    if effort is not None:
        monkeypatch.setattr(translator.settings, _EFFORT_KEY, effort)
    request = {}

    def create(**kwargs):
        request.update(kwargs)
        return SimpleNamespace(choices=[SimpleNamespace(message=SimpleNamespace(content="准备好了。"))])

    client = SimpleNamespace(chat=SimpleNamespace(completions=SimpleNamespace(create=create)))
    monkeypatch.setattr(translator, "_get_openai_client", lambda *_: client)
    assert await translator.translate_presentation_subtitle("準備できたわ。") == "准备好了。"
    if expected is None:
        assert "reasoning_effort" not in request
    else:
        assert request["reasoning_effort"] == expected
