"""The cooperative role query keeps the existing Chat model choices."""

from __future__ import annotations

import json
import asyncio
import base64
import copy
import io
import logging
from contextlib import ExitStack
from types import SimpleNamespace
from unittest.mock import patch

import pytest


MESSAGES = [
    {"role": "system", "content": "Return JSON."},
    {"role": "user", "content": "Current fact"},
]


def _local_metadata(url, **kwargs):
    if url.endswith("/props"):
        data = {"default_generation_settings": {"n_ctx": 16384}}
    elif url.endswith("/apply-template"):
        assert kwargs["json"]["messages"]
        data = {"prompt": "templated messages"}
    elif url.endswith("/tokenize"):
        assert kwargs["json"]["content"] == "templated messages"
        data = {"tokens": [1, 2, 3]}
    else:
        raise AssertionError(url)
    return SimpleNamespace(raise_for_status=lambda: None, json=lambda: data)


def _anthropic_sdk(calls, text="SET", blocks=None, usage=None):
    def create(**kwargs):
        calls.append(kwargs)
        return SimpleNamespace(
            content=blocks if blocks is not None else [SimpleNamespace(type="text", text=text)],
            model="claude-response-model", id="msg_synthetic", stop_reason="end_turn",
            stop_details=None, usage=usage,
        )

    return SimpleNamespace(messages=SimpleNamespace(create=create))


def test_provider_change_drops_an_incompatible_openai_sdk_client() -> None:
    from llm import client

    stale = object()
    with (
        patch.object(client, "LLM_PROVIDER", "deepseek"),
        patch.object(client, "llm_client", stale),
    ):
        client.configure(llm_provider="hybrid2")
        assert client.llm_client is stale
        client.configure(llm_provider="openai")
        assert client.llm_client is None


def test_gemini_message_query_keeps_system_and_user_roles_separate() -> None:
    from llm import client

    calls = []

    def generate(model_client, **kwargs):
        calls.append((model_client, kwargs))
        return '{"say":"ok","action":null}'

    gemini = object()
    with (
        patch.object(client, "LLM_PROVIDER", "gemini"),
        patch.object(client, "gemini_model", gemini),
        patch.object(client, "generate_gemini_text", side_effect=generate),
    ):
        reply = client.remote_llm_messages_query(MESSAGES, max_tokens=321)

    assert reply == '{"say":"ok","action":null}'
    assert calls == [(gemini, {
        "model": client.GEMINI_MODEL_NAME,
        "contents": [{"role": "user", "parts": [{"text": "Current fact"}]}],
        "config": {
            "system_instruction": "Return JSON.",
            "temperature": 0.0,
            "max_output_tokens": 321,
            "response_mime_type": "application/json",
        },
    })]


@pytest.mark.parametrize("response_shape", ["content", "choices"])
def test_bedrock_message_query_uses_the_existing_native_transport(response_shape) -> None:
    from llm import client

    calls = []

    class Body:
        @staticmethod
        def read():
            if response_shape == "choices":
                return json.dumps({"choices": [{"message": {
                    "content": '{"say":"ok","action":null}',
                    "role": "assistant", "refusal": None}, "finish_reason": "stop"}]}).encode()
            return b'{"content":[{"text":"{\\"say\\":\\"ok\\",\\"action\\":null}"}]}'

    class Runtime:
        @staticmethod
        def invoke_model(**kwargs):
            calls.append(kwargs)
            return {"body": Body()}

    with (
        patch.object(client, "LLM_PROVIDER", "bedrock"),
        patch.object(client, "AWS_BEDROCK_AUTH_MODE", "boto3"),
        patch.object(client, "bedrock_runtime_client", Runtime()),
        patch.object(client, "init_llm_client", return_value="bedrock_client"),
    ):
        reply = client.remote_llm_messages_query(MESSAGES, max_tokens=222)

    assert reply == '{"say":"ok","action":null}'
    payload = json.loads(calls[0]["body"])
    assert payload["messages"] == MESSAGES
    assert payload["max_tokens"] == 222


def test_local_openai_compatible_message_query_preserves_messages() -> None:
    from llm import client

    seen = []

    class Response:
        @staticmethod
        def raise_for_status():
            return None

        @staticmethod
        def json():
            return {"choices": [{"message": {"content": "<think>x</think>{\"say\":\"ok\",\"action\":null}"}}]}

    def post(url, **kwargs):
        if not url.endswith("/chat/completions"):
            return _local_metadata(url, **kwargs)
        seen.append((url, kwargs))
        return Response()

    with (
        patch.object(client, "LLM_PROVIDER", "local"),
        patch.object(client, "LOCAL_LLM_TYPE", "llama_server"),
        patch.object(client.requests, "get", side_effect=_local_metadata),
        patch.object(client.requests, "post", side_effect=post),
    ):
        reply = client.remote_llm_messages_query(MESSAGES, max_tokens=111)

    assert reply == '{"say":"ok","action":null}'
    assert seen[0][1]["json"]["messages"] == MESSAGES
    assert seen[0][1]["json"]["max_tokens"] == 111
    assert seen[0][1]["json"]["response_format"] == {
        "type": "json_schema", "json_schema": {"name": "response", "schema": {"type": "object"}}}


def test_original_hybrid_uses_bedrock_for_one_coherent_role_reply() -> None:
    from llm import client

    with (
        patch.object(client, "LLM_PROVIDER", "hybrid"),
        patch.object(
            client,
            "_bedrock_messages_query",
            return_value='{"say":"ok","action":null}',
        ) as query,
    ):
        reply = client.remote_llm_messages_query(MESSAGES)

    assert reply == '{"say":"ok","action":null}'
    assert query.call_args.args == (MESSAGES,)


@pytest.mark.parametrize("provider", [
    "deepseek", "openai", "anthropic", "gemini", "bedrock", "local", "hybrid", "hybrid2", "hybrid3",
])
def test_focus_validator_system_reaches_backend_and_plain_set_is_recognized(provider):
    from llm import client
    from server.focus_policy import audit_focus_modifier

    calls = []
    attrs = {"intent": "execute", "focus": "set", "project_id": "project-a",
        "_host_source_user_text": "Switch to project A and create a checklist."}

    def create(**kwargs):
        calls.append(kwargs)
        return SimpleNamespace(choices=[SimpleNamespace(message=SimpleNamespace(content="SET"))])

    def generate(_client, **kwargs):
        calls.append(kwargs)
        return "SET"

    def invoke(**kwargs):
        calls.append(kwargs)
        return {"body": SimpleNamespace(read=lambda: b'{"content":[{"text":"SET"}]}')}

    def post(url, **kwargs):
        if not url.endswith("/chat/completions"):
            return _local_metadata(url, **kwargs)
        calls.append(kwargs)
        return SimpleNamespace(raise_for_status=lambda: None,
            json=lambda: {"choices": [{"message": {"content": "<think>confirm</think>SET"}}]})

    with (
        patch.object(client, "LLM_PROVIDER", provider),
        patch.object(client, "LOCAL_LLM_TYPE", "llama_server"),
        patch.object(client, "init_llm_client", return_value=None),
        patch.object(client, "llm_client", SimpleNamespace(
            chat=SimpleNamespace(completions=SimpleNamespace(create=create)))),
        patch.object(client, "anthropic_client", _anthropic_sdk(calls)),
        patch.object(client, "gemini_model", object()),
        patch.object(client, "generate_gemini_text", side_effect=generate),
        patch.object(client, "AWS_BEDROCK_AUTH_MODE", "boto3"),
        patch.object(client, "bedrock_runtime_client", SimpleNamespace(invoke_model=invoke)),
        patch.object(client.requests, "get", side_effect=_local_metadata),
        patch.object(client.requests, "post", side_effect=post),
    ):
        audit = asyncio.run(audit_focus_modifier(attrs))

    assert audit.allowed and audit.decision == "set" and audit.outcome == "confirmed"
    assert len(calls) == 1
    request = calls[0]
    if provider == "gemini":
        system = request["config"]["system_instruction"]
        payload = request["contents"][0]["parts"][0]["text"]
        assert request["contents"][0]["role"] == "user"
        assert request["config"]["temperature"] == 0.0
        assert request["config"]["max_output_tokens"] >= 900
        assert "response_mime_type" not in request["config"]
    elif provider == "anthropic":
        [system_block] = request["system"]
        system = system_block["text"]
        assert [message["role"] for message in request["messages"]] == ["user"]
        payload = request["messages"][0]["content"]
        assert "temperature" not in request and "response_format" not in request
        assert request["max_tokens"] >= 900
        assert request["timeout"] == 10.0
    else:
        transport = json.loads(request["body"]) if provider in {"bedrock", "hybrid"} else (
            request["json"] if provider == "local" else request)
        messages = transport["messages"]
        assert [message["role"] for message in messages] == ["system", "user"]
        system, payload = messages[0]["content"], messages[1]["content"]
        assert "response_format" not in transport
        token_key = "max_completion_tokens" if provider in {"openai", "hybrid3"} else "max_tokens"
        assert transport[token_key] >= 900
        if provider not in {"openai", "hybrid3"}:
            assert transport["temperature"] == 0.0
        if provider not in {"bedrock", "hybrid"}:
            assert request["timeout"] == 10.0
    assert system.startswith("You are a narrow control-plane validator.")
    assert "exactly one token: SET, CLEAR, or NONE" in system
    assert json.loads(payload) == {"user_message": attrs["_host_source_user_text"],
        "proposed_focus": "set", "operation_intent": "execute", "project_id_present": True}


def _visual_context():
    from PIL import Image

    buffer = io.BytesIO()
    Image.new("RGB", (2, 3), "red").save(buffer, format="PNG")
    return {
        "reason": "attachment",
        "scope": "user_image",
        "attachment": {"name": "sample.png"},
        "frame": {
            "mime": "image/png",
            "dataBase64": base64.b64encode(buffer.getvalue()).decode("ascii"),
        },
    }


@pytest.mark.parametrize("provider", ["openai", "hybrid3", "deepseek", "hybrid2"])
@pytest.mark.parametrize("with_image", [False, True])
def test_sdk_message_query_preserves_visual_payload_and_json_contract(provider, with_image):
    from llm import client
    from llm.visual_context import visual_notice_text

    messages = MESSAGES[:1] + [
        {"role": "user", "content": "Earlier question"},
        {"role": "assistant", "content": "Earlier reply"},
        MESSAGES[1],
    ]
    original = copy.deepcopy(messages)
    visual = _visual_context() if with_image else None
    calls = []

    def create(**kwargs):
        calls.append(kwargs)
        return SimpleNamespace(choices=[SimpleNamespace(
            message=SimpleNamespace(content='{"say":"ok","action":null}'),
        )])

    sdk = SimpleNamespace(chat=SimpleNamespace(completions=SimpleNamespace(create=create)))
    with (
        patch.object(client, "LLM_PROVIDER", provider),
        patch.object(client, "DEEPSEEK_MODEL_NAME", "deepseek-flash"),
        patch.object(client, "llm_client", sdk),
    ):
        reply = client.remote_llm_messages_query(messages, visual_context=visual)

    assert reply == '{"say":"ok","action":null}'
    assert messages == original
    sent = calls[0]["messages"]
    assert sent[:-1] == original[:-1]
    assert calls[0]["response_format"] == {"type": "json_object"}
    if not with_image:
        assert sent == original
    else:
        assert sent[-1]["role"] == "user"
        assert sent[-1]["content"] == [
            {"type": "text", "text": visual_notice_text("Current fact", visual, supported=True)},
            {"type": "image_url", "image_url": {
                "url": "data:image/png;base64," + visual["frame"]["dataBase64"],
                "detail": "auto",
            }},
        ]


@pytest.mark.parametrize("provider", ["deepseek", "hybrid2"])
@pytest.mark.parametrize("model,supported", [
    ("deepseek-flash", True),
    ("deepseek-v4-flash", True),
    ("deepseek-v4-flash-vision-exp", True),
    ("deepseek-v4-pro", False),
    ("deepseek-chat", False),
])
def test_deepseek_image_capability_follows_requested_model(monkeypatch, provider, model, supported):
    from llm import client

    calls = []

    def create(**kwargs):
        calls.append(kwargs)
        return SimpleNamespace(choices=[SimpleNamespace(
            message=SimpleNamespace(content="ok"),
        )])

    monkeypatch.setattr(client, "LLM_PROVIDER", provider)
    # The per-request model override is authoritative, in both directions.
    monkeypatch.setattr(client, "DEEPSEEK_MODEL_NAME", "deepseek-v4-pro" if supported else "deepseek-flash")
    monkeypatch.setattr(client, "llm_client", SimpleNamespace(
        chat=SimpleNamespace(completions=SimpleNamespace(create=create)),
    ))
    client.remote_llm_messages_query(MESSAGES, model=model, visual_context=_visual_context())
    assert calls[0]["model"] == model
    content = calls[0]["messages"][-1]["content"]
    if supported:
        assert content[1]["type"] == "image_url"
    else:
        assert "[VISUAL_CONTEXT_UNAVAILABLE]" in content


def test_gemini_image_uses_sdk_encoding_and_preserves_conversation_roles():
    from PIL import Image
    from llm import client
    from llm.visual_context import visual_notice_text

    visual = _visual_context()
    messages = MESSAGES[:1] + [
        {"role": "user", "content": "Earlier question"},
        {"role": "assistant", "content": "Earlier reply"},
        MESSAGES[1],
    ]
    original = copy.deepcopy(messages)
    calls = []

    def generate_content(**kwargs):
        calls.append(kwargs)
        return SimpleNamespace(text='{"say":"ok","action":null}')

    sdk = SimpleNamespace(models=SimpleNamespace(generate_content=generate_content))
    with patch.object(client, "LLM_PROVIDER", "gemini"), patch.object(client, "gemini_model", sdk):
        reply = client.remote_llm_messages_query(messages, visual_context=visual)

    assert reply == '{"say":"ok","action":null}'
    assert messages == original
    config = calls[0]["config"]
    assert config["system_instruction"] == "Return JSON."
    assert config["response_mime_type"] == "application/json"
    contents = calls[0]["contents"]
    assert contents[:2] == [
        {"role": "user", "parts": [{"text": "Earlier question"}]},
        {"role": "model", "parts": [{"text": "Earlier reply"}]},
    ]
    assert contents[-1].role == "user"
    text, image = contents[-1].parts
    assert text.text == visual_notice_text("Current fact", visual, supported=True)
    assert image.inline_data.mime_type == "image/png"
    decoded = Image.open(io.BytesIO(image.inline_data.data))
    assert decoded.size == (2, 3)
    assert decoded.getpixel((0, 0)) == (255, 0, 0)


@pytest.mark.parametrize("provider", ["bedrock", "hybrid", "local", "anthropic"])
def test_text_only_transport_explains_visual_limit_without_rejecting_chat(provider):
    from llm import client
    from llm.visual_context import visual_notice_text

    visual = _visual_context()
    messages = copy.deepcopy(MESSAGES)
    notice = {"role": "user", "content": visual_notice_text("Current fact", visual, supported=False)}
    if provider == "anthropic":
        calls = []
        with patch.object(client, "LLM_PROVIDER", provider), patch.object(
            client, "anthropic_client", _anthropic_sdk(calls, '{"say":"ok","action":null}'),
        ):
            reply = client.remote_llm_messages_query(messages, visual_context=visual)
        assert reply == '{"say":"ok","action":null}'
        assert messages == MESSAGES
        assert [block["text"] for block in calls[0]["system"]] == [MESSAGES[0]["content"]]
        assert calls[0]["messages"] == [notice]
        return
    transport = "_local_messages_query" if provider == "local" else "_bedrock_messages_query"
    with patch.object(client, "LLM_PROVIDER", provider), patch.object(
        client, transport, return_value='{"say":"ok","action":null}',
    ) as query:
        reply = client.remote_llm_messages_query(messages, visual_context=visual)

    assert reply == '{"say":"ok","action":null}'
    assert messages == MESSAGES
    assert query.call_args.args[0] == [MESSAGES[0], notice]


@pytest.mark.parametrize("provider", ["openai", "hybrid3", "gemini", "deepseek", "hybrid2", "anthropic"])
def test_multimodal_capture_failure_uses_existing_error_notice(provider):
    from llm import client
    from llm.visual_context import visual_notice_text

    visual = {"error": "capture failed"}
    expected = visual_notice_text("Current fact", visual, supported=False)
    calls = []

    def create(**kwargs):
        calls.append(kwargs)
        return SimpleNamespace(choices=[SimpleNamespace(message=SimpleNamespace(content="{}"))])

    def generate(model_client, **kwargs):
        calls.append(kwargs)
        return "{}"

    with ExitStack() as stack:
        stack.enter_context(patch.object(client, "LLM_PROVIDER", provider))
        stack.enter_context(patch.object(client, "DEEPSEEK_MODEL_NAME", "deepseek-flash"))
        stack.enter_context(patch.object(client, "gemini_model", object()))
        stack.enter_context(patch.object(client, "generate_gemini_text", side_effect=generate))
        stack.enter_context(patch.object(client, "llm_client", SimpleNamespace(
            chat=SimpleNamespace(completions=SimpleNamespace(create=create))),
        ))
        stack.enter_context(patch.object(client, "anthropic_client", _anthropic_sdk(calls, "{}")))
        client.remote_llm_messages_query(MESSAGES, visual_context=visual)

    if provider == "gemini":
        assert calls[0]["contents"][-1] == {"role": "user", "parts": [{"text": expected}]}
    else:
        assert calls[0]["messages"][-1] == {"role": "user", "content": expected}
    assert MESSAGES[1]["content"] == "Current fact"


class _Stream:
    def __init__(self, chunks):
        self.chunks = iter(chunks)
        self.closed = False
        self.consumed = 0

    def __iter__(self):
        return self

    def __next__(self):
        self.consumed += 1
        return next(self.chunks)

    def close(self):
        self.closed = True

    def __enter__(self):
        return self

    def __exit__(self, *args):
        self.close()


def _anthropic_text_delta(text):
    from anthropic.types import RawContentBlockDeltaEvent, TextDelta

    return RawContentBlockDeltaEvent(
        type="content_block_delta", index=0, delta=TextDelta(type="text_delta", text=text))


def _anthropic_stream_end(stop_reason):
    from anthropic.types import MessageDeltaUsage, RawMessageDeltaEvent, RawMessageStopEvent
    from anthropic.types.raw_message_delta_event import Delta

    return [
        RawMessageDeltaEvent(type="message_delta", delta=Delta(stop_reason=stop_reason),
            usage=MessageDeltaUsage(output_tokens=3)),
        RawMessageStopEvent(type="message_stop"),
    ]


def _aws_frame(payload):
    """A real AWS EventStream frame, including both CRCs."""
    import struct
    import zlib

    body = json.dumps({"bytes": base64.b64encode(json.dumps(payload).encode()).decode()}).encode()
    prelude = struct.pack(">II", len(body) + 16, 0)
    message = prelude + struct.pack(">I", zlib.crc32(prelude)) + body
    return message + struct.pack(">I", zlib.crc32(message))


@pytest.mark.parametrize("backend", [
    "openai", "deepseek", "hybrid2", "hybrid3", "gemini", "anthropic",
    "bedrock", "hybrid", "bedrock-bearer", "bedrock-bearer-pooled",
    "ollama", "lmstudio", "llama_server",
])
@pytest.mark.parametrize("failure", [None, RuntimeError, asyncio.CancelledError])
@pytest.mark.parametrize("json_output", [True, False])
def test_message_stream_is_one_request_and_closes_on_callback_failure(backend, failure, json_output, caplog):
    from llm import client

    caplog.set_level("INFO", logger="llm.client")

    parts = ['{"action":null,"say":"', 'Hello。', '"}'] if json_output else ['完了したわ。', '結果は', 'こちら。']
    calls = []
    observed = []
    delivered = []
    visual = _visual_context()
    messages = copy.deepcopy(MESSAGES)
    sdk_backends = {"openai", "deepseek", "hybrid2", "hybrid3"}
    local_backends = {"ollama", "lmstudio", "llama_server"}
    bearer = backend.startswith("bedrock-bearer")
    provider = "local" if backend in local_backends else "bedrock" if bearer else backend

    if backend in sdk_backends:
        chunks = [SimpleNamespace(
            model="observed-model", id="response-id",
            choices=[SimpleNamespace(delta=SimpleNamespace(content=part), finish_reason=None)],
        ) for part in parts]
        chunks.append(SimpleNamespace(
            model="observed-model", id="response-id",
            choices=[SimpleNamespace(delta=SimpleNamespace(content=None), finish_reason="stop")],
        ))
    elif backend == "gemini":
        chunks = [SimpleNamespace(text=part) for part in parts]
    elif backend == "anthropic":
        chunks = [_anthropic_text_delta(part) for part in parts] + _anthropic_stream_end("end_turn")
    elif backend in {"bedrock", "hybrid"} or bearer:
        payloads = [{"type": "content_block_delta", "delta": {"text": part}} for part in parts]
        if bearer:
            chunks = [_aws_frame(payload) for payload in payloads]
        else:
            chunks = [{"chunk": {"bytes": json.dumps(payload).encode()}} for payload in payloads]
    elif backend == "ollama":
        chunks = [json.dumps({"message": {"content": part}, "done": False}).encode() for part in parts]
    else:
        chunks = [('data: ' + json.dumps({"choices": [{"delta": {"content": part}}]})).encode() for part in parts]
    stream = _Stream(chunks)

    def create(*args, **kwargs):
        if backend == "llama_server" and args and not args[0].endswith("/chat/completions"):
            return _local_metadata(*args, **kwargs)
        calls.append(kwargs)
        if backend in {"bedrock", "hybrid"}:
            return {"body": stream}
        return stream

    stream.raise_for_status = lambda: None
    stream.iter_lines = lambda: iter(stream)
    stream.iter_content = lambda **kwargs: iter(stream)
    stream.iter_bytes = lambda: iter(stream)

    def on_text(text):
        # Each callback runs before pulling the next token, not after buffering.
        assert stream.consumed == len(delivered) + 1
        delivered.append(text)
        if failure is not None:
            raise failure("stop this query")

    with ExitStack() as stack:
        stack.enter_context(patch.object(client, "LLM_PROVIDER", provider))
        stack.enter_context(patch.object(client, "init_llm_client", return_value=None))
        stack.enter_context(patch.object(client, "DEEPSEEK_MODEL_NAME", "deepseek-flash"))
        stack.enter_context(patch.object(client, "llm_client", SimpleNamespace(
            chat=SimpleNamespace(completions=SimpleNamespace(create=create)),
        )))
        stack.enter_context(patch.object(client, "gemini_model", SimpleNamespace(
            models=SimpleNamespace(generate_content_stream=create),
        )))
        stack.enter_context(patch.object(client, "anthropic_client", SimpleNamespace(
            messages=SimpleNamespace(create=create),
        )))
        stack.enter_context(patch.object(client, "LOCAL_LLM_TYPE", backend))
        stack.enter_context(patch.object(client.requests, "get", side_effect=_local_metadata))
        stack.enter_context(patch.object(client.requests, "post", side_effect=create))
        stack.enter_context(patch.object(client, "AWS_BEDROCK_AUTH_MODE", "bearer" if bearer else "auto"))
        stack.enter_context(patch.object(client, "AWS_BEDROCK_BEARER_TOKEN", "test-token"))
        stack.enter_context(patch.object(client, "bedrock_http_client", SimpleNamespace(
            stream=create,
        ) if backend == "bedrock-bearer-pooled" else None))
        stack.enter_context(patch.object(client, "bedrock_runtime_client", SimpleNamespace(
            invoke_model_with_response_stream=create,
        )))
        if failure is None:
            reply = client.remote_llm_messages_query(
                messages, on_text=on_text, visual_context=visual, response_observer=observed.append,
                json_output=json_output, temperature=0.7,
                turn_id="timed-turn",
            )
            assert reply == "".join(parts)
            assert delivered == parts
            assert observed[0]["content"] == reply
            if backend in sdk_backends:
                assert observed[0]["response_model"] == "observed-model"
                assert observed[0]["response_id"] == "response-id"
                assert observed[0]["finish_reason"] == "stop"
            if backend == "anthropic":
                assert observed[0]["finish_reason"] == "end_turn"
        else:
            with pytest.raises(failure, match="stop this query"):
                client.remote_llm_messages_query(messages, on_text=on_text, visual_context=visual,
                    json_output=json_output, temperature=0.7, turn_id="timed-turn")
            assert stream.consumed == 1
    assert len(calls) == 1
    if backend in {"openai", "hybrid3", "anthropic"}:
        # These adapters do not forward the caller's sampling temperature.
        assert "temperature" not in calls[0]
    else:
        sampling = (calls[0]["config"] if backend == "gemini" else
            json.loads(calls[0]["body"]) if backend in {"bedrock", "hybrid"} else
            calls[0]["json"]["options"] if backend == "ollama" else
            calls[0]["json"] if backend in local_backends or bearer else calls[0])
        assert sampling["temperature"] == 0.7
    assert stream.closed
    timing = [record.getMessage() for record in caplog.records
        if "[MODEL-LATENCY]" in record.getMessage()]
    assert len(timing) == 2
    assert "stage=request_start" in timing[0] and "stage=first_text" in timing[1]
    assert all("turn_id=timed-turn" in line for line in timing)
    assert timing[0].split("request_id=")[1].split()[0] == timing[1].split("request_id=")[1].split()[0]
    assert all(part not in line for part in parts for line in timing)
    assert messages == MESSAGES
    if backend in sdk_backends:
        assert calls[0]["stream"] is True
        assert ("response_format" in calls[0]) is json_output
    elif backend in local_backends:
        assert calls[0]["stream"] is True
        assert calls[0]["json"]["stream"] is True
        if backend == "ollama":
            assert ("format" in calls[0]["json"]) is json_output
        else:
            assert ("response_format" in calls[0]["json"]) is json_output
    elif backend in {"bedrock", "hybrid"}:
        assert json.loads(calls[0]["body"])["stream"] is True
    elif bearer:
        assert calls[0]["json"]["stream"] is True
    elif backend == "anthropic":
        # JSON is prompt-only, and the image takes the text-only notice path.
        assert calls[0]["stream"] is True
        assert "response_format" not in calls[0] and "output_config" in calls[0]
        assert "[VISUAL_CONTEXT_UNAVAILABLE]" in calls[0]["messages"][-1]["content"]
    if backend in sdk_backends:
        assert calls[0]["messages"][-1]["content"][1]["type"] == "image_url"
        if json_output:
            assert calls[0]["response_format"] == {"type": "json_object"}
    if backend == "gemini":
        assert calls[0]["contents"][-1].parts[1].inline_data.mime_type == "image/png"
        assert ("response_mime_type" in calls[0]["config"]) is json_output


def test_model_timing_excludes_client_preparation_and_ignores_empty_chunks(monkeypatch, caplog):
    from llm import client

    caplog.set_level("INFO", logger="llm.client")
    ticks = iter([10.0, 10.1, 10.35, 20.0, 20.2, 20.7])
    monkeypatch.setattr(client, "time", SimpleNamespace(perf_counter=lambda:next(ticks)))
    monkeypatch.setattr(client, "LLM_PROVIDER", "deepseek")

    def create(**kwargs):
        assert "turn_id" not in kwargs
        return _Stream([SimpleNamespace(choices=[SimpleNamespace(
            delta=SimpleNamespace(content=part), finish_reason=None)])
            for part in (None, "", "first", "second")])

    monkeypatch.setattr(client, "llm_client", SimpleNamespace(
        chat=SimpleNamespace(completions=SimpleNamespace(create=create))))
    for turn in ("one", "two"):
        assert client.remote_llm_messages_query(MESSAGES, turn_id=turn,
            on_text=lambda _:None) == "firstsecond"
    timing = [record.getMessage() for record in caplog.records if "[MODEL-LATENCY]" in record.getMessage()]
    assert "prepare_ms=100.0" in timing[0] and "ms=250.0" in timing[1]
    assert "prepare_ms=200.0" in timing[2] and "ms=500.0" in timing[3]
    assert timing[0].split("request_id=")[1].split()[0] != timing[2].split("request_id=")[1].split()[0]


def test_persistent_cli_is_rejected_before_query_or_delivery():
    from llm import client

    delivered = []
    with (
        patch.object(client, "LLM_PROVIDER", "local"),
        patch.object(client, "LOCAL_LLM_TYPE", "cli"),
        patch("asyncio.create_subprocess_exec") as query,
    ):
        for _ in range(4):
            with pytest.raises(RuntimeError, match="LOCAL_LLM_TYPE=llama_server"):
                client.remote_llm_messages_query(MESSAGES, on_text=delivered.append)
    assert delivered == []
    query.assert_not_called()


def test_bedrock_native_stream_error_closes_and_does_not_retry_with_bearer():
    from llm import client

    stream = _Stream([
        {"chunk": {"bytes": b'{"type":"content_block_delta","delta":{"text":"{"}}'}},
        {"modelStreamErrorException": {"message": "interrupted"}},
    ])
    delivered = []
    with (
        patch.object(client, "LLM_PROVIDER", "bedrock"),
        patch.object(client, "init_llm_client", return_value=None),
        patch.object(client, "AWS_BEDROCK_AUTH_MODE", "auto"),
        patch.object(client, "AWS_BEDROCK_BEARER_TOKEN", "test-token"),
        patch.object(client, "bedrock_runtime_client") as runtime,
        patch.object(client, "bedrock_http_client") as http,
        patch.object(client.requests, "post") as post,
    ):
        runtime.invoke_model_with_response_stream.return_value = {"body": stream}
        with pytest.raises(RuntimeError, match="modelStreamErrorException"):
            client.remote_llm_messages_query(MESSAGES, on_text=delivered.append)
        runtime.invoke_model_with_response_stream.assert_called_once()
        http.stream.assert_not_called()
        post.assert_not_called()
    assert delivered == ["{"]
    assert stream.closed


@pytest.mark.parametrize("provider", [
    "openai", "deepseek", "hybrid2", "hybrid3", "gemini", "bedrock", "hybrid", "local",
])
def test_completed_presentation_is_one_native_text_request(provider):
    from llm import client

    reply = '完了したわ。コード例: {"action":"not an instruction"}'
    calls = []

    def create(**kwargs):
        calls.append(kwargs)
        return SimpleNamespace(choices=[SimpleNamespace(message=SimpleNamespace(content=reply))])

    def generate(_client, **kwargs):
        calls.append(kwargs)
        return reply

    def invoke(**kwargs):
        calls.append(kwargs)
        return {"body":SimpleNamespace(read=lambda:json.dumps({"content":[{"text":reply}]}).encode())}

    def post(_url, **kwargs):
        calls.append(kwargs)
        return SimpleNamespace(raise_for_status=lambda:None, json=lambda:{"message":{"content":reply}})

    with (
        patch.object(client, "LLM_PROVIDER", provider),
        patch.object(client, "LOCAL_LLM_TYPE", "ollama"),
        patch.object(client, "llm_client", SimpleNamespace(
            chat=SimpleNamespace(completions=SimpleNamespace(create=create)))),
        patch.object(client, "gemini_model", object()),
        patch.object(client, "generate_gemini_text", side_effect=generate),
        patch.object(client, "init_llm_client", return_value=None),
        patch.object(client, "AWS_BEDROCK_AUTH_MODE", "boto3"),
        patch.object(client, "bedrock_runtime_client", SimpleNamespace(invoke_model=invoke)),
        patch.object(client.requests, "post", side_effect=post),
    ):
        assert client.remote_llm_messages_query(MESSAGES, json_output=False) == reply
    assert len(calls) == 1
    assert "response_format" not in calls[0]
    if provider == "gemini":
        assert "response_mime_type" not in calls[0]["config"]
    if provider == "local":
        assert "format" not in calls[0]["json"]


@pytest.mark.parametrize("json_output", [True, False])
@pytest.mark.parametrize("model", [None, "claude-override"])
def test_anthropic_query_sends_one_request_shape_and_joins_text_blocks(json_output, model):
    from llm import client

    messages = MESSAGES[:1] + [
        {"role": "user", "content": "Earlier question"},
        {"role": "assistant", "content": "Earlier reply"},
        MESSAGES[1],
    ]
    original = copy.deepcopy(messages)
    calls = []
    observed = []
    blocks = [
        SimpleNamespace(type="thinking", thinking=""),
        SimpleNamespace(type="text", text='{"say":"ok",'),
        SimpleNamespace(type="text", text='"action":null}'),
    ]
    with (
        patch.object(client, "LLM_PROVIDER", "anthropic"),
        patch.object(client, "ANTHROPIC_MODEL_NAME", "claude-setting"),
        patch.object(client, "ANTHROPIC_EFFORT", "high"),
        patch.object(client, "anthropic_client", _anthropic_sdk(calls, blocks=blocks)),
    ):
        reply = client.remote_llm_messages_query(
            messages, temperature=0.7, max_tokens=321, timeout=12.5,
            model=model, json_output=json_output, response_observer=observed.append,
        )

    assert reply == '{"say":"ok","action":null}'
    assert messages == original
    assert observed == [{
        "provider": "anthropic", "requested_model": model or "claude-setting",
        "response_model": "claude-response-model", "response_id": "msg_synthetic",
        "finish_reason": "end_turn", "content_type": "str", "content": reply,
    }]
    # Exact equality: no sampling, thinking, format, tool_choice or fallbacks
    # field, and json_output adds nothing; JSON is requested by the prompt.
    assert calls == [{
        "model": model or "claude-setting",
        # The cache breakpoint sits on the system prompt: Main Chat's last
        # message carries a per-turn frame, so a breakpoint there never reads.
        "system": [{"type": "text", "text": "Return JSON.", "cache_control": {"type": "ephemeral"}}],
        "messages": original[1:],
        "max_tokens": 321,
        "output_config": {"effort": "high"},
        "timeout": 12.5,
    }]


def test_anthropic_stream_reports_message_facts_and_skips_non_text_deltas():
    from anthropic.types import (
        Message, RawContentBlockStartEvent, RawContentBlockStopEvent, RawMessageStartEvent,
        RawContentBlockDeltaEvent, SignatureDelta, TextBlock, ThinkingBlock, ThinkingDelta, Usage,
    )
    from llm import client

    events = [
        RawMessageStartEvent(type="message_start", message=Message(
            id="msg_streamed", type="message", role="assistant", content=[],
            model="claude-response-model", stop_reason=None, stop_sequence=None,
            usage=Usage(input_tokens=5, output_tokens=1))),
        RawContentBlockStartEvent(type="content_block_start", index=0,
            content_block=ThinkingBlock(type="thinking", thinking="", signature="")),
        RawContentBlockDeltaEvent(type="content_block_delta", index=0,
            delta=ThinkingDelta(type="thinking_delta", thinking="private reasoning")),
        RawContentBlockDeltaEvent(type="content_block_delta", index=0,
            delta=SignatureDelta(type="signature_delta", signature="sig")),
        RawContentBlockStopEvent(type="content_block_stop", index=0),
        RawContentBlockStartEvent(type="content_block_start", index=1,
            content_block=TextBlock(type="text", text="")),
        _anthropic_text_delta('{"say":"ok",'),
        _anthropic_text_delta('"action":null}'),
        RawContentBlockStopEvent(type="content_block_stop", index=1),
        *_anthropic_stream_end("max_tokens"),
    ]
    stream = _Stream(events)
    calls = []
    delivered = []
    observed = []

    def create(**kwargs):
        calls.append(kwargs)
        return stream

    def consume(text):
        # Each text delta arrives before the event after it is read.
        delivered.append((stream.consumed, text))

    with (
        patch.object(client, "LLM_PROVIDER", "anthropic"),
        patch.object(client, "anthropic_client", SimpleNamespace(messages=SimpleNamespace(create=create))),
    ):
        reply = client.remote_llm_messages_query(
            MESSAGES, model="claude-override", on_text=consume, response_observer=observed.append)

    assert reply == '{"say":"ok","action":null}'
    assert delivered == [(7, '{"say":"ok",'), (8, '"action":null}')]
    assert len(calls) == 1 and calls[0]["stream"] is True
    assert stream.closed
    assert observed == [{
        "provider": "anthropic", "requested_model": "claude-override",
        "response_model": "claude-response-model", "response_id": "msg_streamed",
        "finish_reason": "max_tokens", "content_type": "str", "content": reply,
    }]


def _refusal_details(category):
    from anthropic.types import RefusalStopDetails

    return RefusalStopDetails(type="refusal", category=category,
        explanation="Synthetic explanation.")


def _assert_refusal_logged_privately(caplog, category):
    from llm import client

    # The refusal is the one warning the client logs for the request.
    logged = [record.getMessage() for record in caplog.records
              if record.name == client.__name__ and record.levelno >= logging.WARNING]
    assert len(logged) == 1
    assert "anthropic" in logged[0] and str(category) in logged[0]
    for private in ("synthetic-secret", "Current fact", "Return JSON.", "partial reply",
                    "Synthetic explanation."):
        assert private not in caplog.text


@pytest.mark.parametrize("category", ["cyber", None])
def test_anthropic_refusal_fails_the_query_with_its_category(category, caplog):
    from anthropic.types import Message, TextBlock, Usage
    from llm import client

    calls = []

    def create(**kwargs):
        calls.append(kwargs)
        return Message(id="msg_refused", type="message", role="assistant",
            content=[TextBlock(type="text", text="partial reply")],
            model="claude-response-model", stop_reason="refusal",
            stop_details=_refusal_details(category), stop_sequence=None,
            usage=Usage(input_tokens=5, output_tokens=1))

    caplog.set_level(logging.DEBUG, logger=client.__name__)
    with (
        patch.object(client, "LLM_PROVIDER", "anthropic"),
        patch.object(client, "ANTHROPIC_API_KEY", "synthetic-secret"),
        patch.object(client, "anthropic_client", SimpleNamespace(messages=SimpleNamespace(create=create))),
        pytest.raises(client.ModelStopError) as refused,
    ):
        client.remote_llm_messages_query(MESSAGES)

    assert refused.value.provider == "anthropic"
    assert refused.value.category == category
    assert "anthropic" in str(refused.value) and str(category) in str(refused.value)
    # One request: no retry and no server-side fallback model.
    assert len(calls) == 1 and "fallbacks" not in calls[0]
    _assert_refusal_logged_privately(caplog, category)


def test_anthropic_mid_stream_refusal_fails_after_the_stream_ends(caplog):
    from anthropic.types import MessageDeltaUsage, RawMessageDeltaEvent, RawMessageStopEvent
    from anthropic.types.raw_message_delta_event import Delta
    from llm import client

    events = [
        _anthropic_text_delta("partial reply"),
        RawMessageDeltaEvent(type="message_delta", delta=Delta(
            stop_reason="refusal", stop_details=_refusal_details("bio")),
            usage=MessageDeltaUsage(output_tokens=3)),
        RawMessageStopEvent(type="message_stop"),
    ]
    stream = _Stream(events)
    calls = []
    delivered = []

    def create(**kwargs):
        calls.append(kwargs)
        return stream

    caplog.set_level(logging.DEBUG, logger=client.__name__)
    with (
        patch.object(client, "LLM_PROVIDER", "anthropic"),
        patch.object(client, "ANTHROPIC_API_KEY", "synthetic-secret"),
        patch.object(client, "anthropic_client", SimpleNamespace(messages=SimpleNamespace(create=create))),
        pytest.raises(client.ModelStopError) as refused,
    ):
        client.remote_llm_messages_query(MESSAGES, on_text=delivered.append)

    assert refused.value.provider == "anthropic" and refused.value.category == "bio"
    # Text delivered before the refusal stays delivered; the stream was read
    # to its end and closed, and nothing was retried.
    assert delivered == ["partial reply"]
    assert stream.consumed == len(events) + 1 and stream.closed
    assert len(calls) == 1 and calls[0]["stream"] is True and "fallbacks" not in calls[0]
    _assert_refusal_logged_privately(caplog, "bio")


def _assert_budget_stop_logged_privately(caplog):
    from llm import client

    logged = [record.getMessage() for record in caplog.records
              if record.name == client.__name__ and record.levelno >= logging.WARNING]
    assert len(logged) == 1
    assert "anthropic" in logged[0] and "max_tokens" in logged[0] and "900" in logged[0]
    for private in ("synthetic-secret", "Current fact", "Return JSON.", "private reasoning"):
        assert private not in caplog.text


def test_anthropic_stream_that_thinks_away_the_budget_fails_before_any_text(caplog):
    from anthropic.types import (
        Message, RawContentBlockDeltaEvent, RawContentBlockStartEvent, RawContentBlockStopEvent,
        RawMessageStartEvent, ThinkingBlock, ThinkingDelta, Usage,
    )
    from llm import client

    # Thinking counts toward max_tokens: a turn that thinks first can stop at
    # the budget with nothing to speak. That fails like a refusal does.
    events = [
        RawMessageStartEvent(type="message_start", message=Message(
            id="msg_thought", type="message", role="assistant", content=[],
            model="claude-response-model", stop_reason=None, stop_sequence=None,
            usage=Usage(input_tokens=5, output_tokens=1))),
        RawContentBlockStartEvent(type="content_block_start", index=0,
            content_block=ThinkingBlock(type="thinking", thinking="", signature="")),
        RawContentBlockDeltaEvent(type="content_block_delta", index=0,
            delta=ThinkingDelta(type="thinking_delta", thinking="private reasoning")),
        RawContentBlockStopEvent(type="content_block_stop", index=0),
        *_anthropic_stream_end("max_tokens"),
    ]
    stream = _Stream(events)
    calls = []
    delivered = []

    def create(**kwargs):
        calls.append(kwargs)
        return stream

    caplog.set_level(logging.DEBUG, logger=client.__name__)
    with (
        patch.object(client, "LLM_PROVIDER", "anthropic"),
        patch.object(client, "ANTHROPIC_API_KEY", "synthetic-secret"),
        patch.object(client, "anthropic_client", SimpleNamespace(messages=SimpleNamespace(create=create))),
        pytest.raises(client.ModelStopError) as stopped,
    ):
        client.remote_llm_messages_query(MESSAGES, max_tokens=900, on_text=delivered.append)

    assert stopped.value.provider == "anthropic" and stopped.value.stop_reason == "max_tokens"
    assert "anthropic" in str(stopped.value) and "max_tokens" in str(stopped.value)
    assert delivered == []
    assert stream.closed
    assert len(calls) == 1
    _assert_budget_stop_logged_privately(caplog)


def test_anthropic_reply_that_thinks_away_the_budget_fails_before_any_text(caplog):
    from llm import client

    calls = []
    blocks = [SimpleNamespace(type="thinking", thinking="private reasoning")]
    sdk = _anthropic_sdk(calls, blocks=blocks)
    create = sdk.messages.create
    sdk.messages.create = lambda **kwargs: SimpleNamespace(
        **{**vars(create(**kwargs)), "stop_reason": "max_tokens"})

    caplog.set_level(logging.DEBUG, logger=client.__name__)
    with (
        patch.object(client, "LLM_PROVIDER", "anthropic"),
        patch.object(client, "ANTHROPIC_API_KEY", "synthetic-secret"),
        patch.object(client, "anthropic_client", sdk),
        pytest.raises(client.ModelStopError) as stopped,
    ):
        client.remote_llm_messages_query(MESSAGES, max_tokens=900, json_output=True)

    assert stopped.value.stop_reason == "max_tokens"
    assert len(calls) == 1
    _assert_budget_stop_logged_privately(caplog)


# Anthropic reports uncached, cache-write and cache-read input separately; the
# neutral record counts all three as input and the cache reads as cached input.
# Without output_tokens_details, reasoning tokens are unknown.
ANTHROPIC_USAGE = dict(input_tokens=7, cache_creation_input_tokens=11, cache_read_input_tokens=13)
NEUTRAL_USAGE = {"input_tokens": 31, "cached_input_tokens": 13, "output_tokens": 17, "reasoning_tokens": None}


def _usage_events(events, model):
    started, *rest = events
    assert started == {"kind": "started", "request_id": started["request_id"],
                       "turn_id": "usage-turn", "provider": "anthropic", "model": model}
    assert len(started["request_id"]) == 32
    for event in rest:
        assert {key: event[key] for key in started if key != "kind"} == {
            key: started[key] for key in started if key != "kind"}
    return [event["kind"] for event in events], [event.get("usage") for event in rest]


def test_anthropic_message_usage_reaches_the_usage_observer():
    from anthropic.types import Usage
    from llm import client

    calls = []
    events = []
    with (
        patch.object(client, "LLM_PROVIDER", "anthropic"),
        patch.object(client, "ANTHROPIC_MODEL_NAME", "claude-setting"),
        patch.object(client, "anthropic_client", _anthropic_sdk(
            calls, usage=Usage(**ANTHROPIC_USAGE, output_tokens=17))),
    ):
        assert client.remote_llm_messages_query(
            MESSAGES, turn_id="usage-turn", usage_observer=events.append) == "SET"

    assert _usage_events(events, "claude-setting") == (["started", "usage"], [NEUTRAL_USAGE])
    assert len(calls) == 1


def _anthropic_usage_stream(start_usage, delta_usage, stop_reason="end_turn", stop_details=None):
    from anthropic.types import (
        Message, MessageDeltaUsage, RawMessageDeltaEvent, RawMessageStartEvent, RawMessageStopEvent,
    )
    from anthropic.types.raw_message_delta_event import Delta

    return _Stream([
        RawMessageStartEvent.model_construct(type="message_start", message=Message.model_construct(
            id="msg_streamed", type="message", role="assistant", content=[],
            model="claude-response-model", stop_reason=None, usage=start_usage)),
        _anthropic_text_delta("SET"),
        RawMessageDeltaEvent.model_construct(type="message_delta", delta=Delta(
            stop_reason=stop_reason, stop_details=stop_details),
            usage=delta_usage if delta_usage is not None else MessageDeltaUsage(output_tokens=17)),
        RawMessageStopEvent(type="message_stop"),
    ])


@pytest.mark.parametrize("cumulative_input", [False, True])
def test_anthropic_stream_usage_reaches_the_usage_observer_once(cumulative_input):
    from anthropic.types import MessageDeltaUsage, Usage
    from llm import client
    from reply_usage import RoleUsageReceipt

    # message_start carries the input counts; message_delta carries cumulative
    # output and may repeat cumulative input counts.
    start = Usage(**ANTHROPIC_USAGE, output_tokens=1)
    delta = MessageDeltaUsage(**(ANTHROPIC_USAGE if cumulative_input else {}), output_tokens=17)
    stream = _anthropic_usage_stream(start, delta)
    events = []
    receipt = RoleUsageReceipt("usage-turn")

    def observe(event):
        events.append(event)
        receipt.observe(event)

    with (
        patch.object(client, "LLM_PROVIDER", "anthropic"),
        patch.object(client, "anthropic_client", SimpleNamespace(
            messages=SimpleNamespace(create=lambda **kwargs: stream))),
    ):
        assert client.remote_llm_messages_query(
            MESSAGES, model="claude-override", turn_id="usage-turn",
            on_text=lambda _text: None, usage_observer=observe) == "SET"

    assert _usage_events(events, "claude-override") == (["started", "usage"], [NEUTRAL_USAGE])
    report = receipt.report()
    assert (report["attempts"], report["known"], report["usage"]) == (1, 1, NEUTRAL_USAGE)
    assert stream.closed


@pytest.mark.parametrize(("streaming", "thinking", "reasoning"), [
    (False, 5, 5), (True, 5, 5),
    # Thinking counts toward output tokens; a larger count is malformed.
    (False, 18, None),
], ids=["message", "stream", "exceeds-output"])
def test_anthropic_thinking_tokens_are_reported_as_reasoning_tokens(streaming, thinking, reasoning):
    from anthropic.types import MessageDeltaUsage, OutputTokensDetails, Usage
    from llm import client

    details = OutputTokensDetails(thinking_tokens=thinking)
    if streaming:
        # message_delta's cumulative count overrides message_start's.
        stream = _anthropic_usage_stream(
            Usage(**ANTHROPIC_USAGE, output_tokens=1,
                  output_tokens_details=OutputTokensDetails(thinking_tokens=0)),
            MessageDeltaUsage(output_tokens=17, output_tokens_details=details))
        sdk = SimpleNamespace(messages=SimpleNamespace(create=lambda **kwargs: stream))
    else:
        sdk = _anthropic_sdk([], usage=Usage(**ANTHROPIC_USAGE, output_tokens=17,
                                             output_tokens_details=details))
    events = []
    with (
        patch.object(client, "LLM_PROVIDER", "anthropic"),
        patch.object(client, "anthropic_client", sdk),
    ):
        assert client.remote_llm_messages_query(
            MESSAGES, model="claude-override", turn_id="usage-turn",
            on_text=(lambda _text: None) if streaming else None,
            usage_observer=events.append) == "SET"

    assert _usage_events(events, "claude-override") == (
        ["started", "usage"], [{**NEUTRAL_USAGE, "reasoning_tokens": reasoning}])


@pytest.mark.parametrize("streaming", [False, True])
@pytest.mark.parametrize("usage", [
    None,
    SimpleNamespace(input_tokens=7, output_tokens=17),
    SimpleNamespace(**{**ANTHROPIC_USAGE, "cache_read_input_tokens": None}, output_tokens=17),
    SimpleNamespace(**{**ANTHROPIC_USAGE, "input_tokens": -1}, output_tokens=17),
    SimpleNamespace(**ANTHROPIC_USAGE, output_tokens=True),
    SimpleNamespace(**{**ANTHROPIC_USAGE, "cache_creation_input_tokens": "11"}, output_tokens=17),
], ids=["absent", "no-cache-fields", "null-cache-read", "negative", "bool", "string"])
def test_malformed_anthropic_usage_yields_no_usage_event(streaming, usage):
    from llm import client

    events = []
    if streaming:
        # The same report arrives split across message_start and message_delta.
        delta = None if usage is None else SimpleNamespace(output_tokens=usage.output_tokens)
        start = None if usage is None else SimpleNamespace(**{
            key: value for key, value in vars(usage).items() if key != "output_tokens"})
        stream = _anthropic_usage_stream(start, delta)
        sdk = SimpleNamespace(messages=SimpleNamespace(create=lambda **kwargs: stream))
    else:
        sdk = _anthropic_sdk([], usage=usage)
    with (
        patch.object(client, "LLM_PROVIDER", "anthropic"),
        patch.object(client, "anthropic_client", sdk),
    ):
        assert client.remote_llm_messages_query(
            MESSAGES, turn_id="usage-turn", usage_observer=events.append,
            on_text=(lambda _text: None) if streaming else None) == "SET"

    assert [event["kind"] for event in events] == ["started"]


@pytest.mark.parametrize("streaming", [False, True])
def test_anthropic_usage_without_observer_logs_nothing_extra(streaming, caplog):
    from anthropic.types import MessageDeltaUsage, Usage
    from llm import client

    caplog.set_level("DEBUG")
    usage = Usage(**ANTHROPIC_USAGE, output_tokens=17)
    if streaming:
        stream = _anthropic_usage_stream(usage, MessageDeltaUsage(output_tokens=17))
        sdk = SimpleNamespace(messages=SimpleNamespace(create=lambda **kwargs: stream))
    else:
        sdk = _anthropic_sdk([], usage=usage)
    with (
        patch.object(client, "LLM_PROVIDER", "anthropic"),
        patch.object(client, "anthropic_client", sdk),
    ):
        assert client.remote_llm_messages_query(
            MESSAGES, on_text=(lambda _text: None) if streaming else None) == "SET"

    lines = [record.getMessage() for record in caplog.records]
    # Only the existing stream latency lines; no usage or observer log.
    assert len(lines) == (2 if streaming else 0)
    assert all("[MODEL-LATENCY]" in line for line in lines)


@pytest.mark.parametrize("streaming", [False, True])
def test_anthropic_refusal_reports_usage_before_failing(streaming):
    from anthropic.types import Message, MessageDeltaUsage, TextBlock, Usage
    from llm import client
    from reply_usage import RoleUsageReceipt

    # A refused request still consumed tokens: its usage is reported once,
    # then the turn fails with the refusal.
    usage = Usage(**ANTHROPIC_USAGE, output_tokens=17)
    details = _refusal_details("cyber")
    if streaming:
        stream = _anthropic_usage_stream(usage, MessageDeltaUsage(output_tokens=17),
                                         stop_reason="refusal", stop_details=details)
        create = lambda **kwargs: stream  # noqa: E731
    else:
        def create(**kwargs):
            return Message(id="msg_refused", type="message", role="assistant",
                content=[TextBlock(type="text", text="SET")], model="claude-response-model",
                stop_reason="refusal", stop_details=details, stop_sequence=None, usage=usage)
    events = []
    receipt = RoleUsageReceipt("usage-turn")

    def observe(event):
        events.append(event)
        receipt.observe(event)

    with (
        patch.object(client, "LLM_PROVIDER", "anthropic"),
        patch.object(client, "ANTHROPIC_MODEL_NAME", "claude-setting"),
        patch.object(client, "anthropic_client", SimpleNamespace(messages=SimpleNamespace(create=create))),
        pytest.raises(client.ModelStopError) as refused,
    ):
        client.remote_llm_messages_query(
            MESSAGES, turn_id="usage-turn", usage_observer=observe,
            on_text=(lambda _text: None) if streaming else None)

    assert refused.value.category == "cyber"
    assert _usage_events(events, "claude-setting") == (["started", "usage"], [NEUTRAL_USAGE])
    report = receipt.report()
    assert (report["attempts"], report["known"], report["usage"]) == (1, 1, NEUTRAL_USAGE)


@pytest.mark.parametrize("effort, sent", [("low", "low"), ("high", "high"), ("none", "none"), ("omit", None)])
def test_openai_reasoning_effort_follows_the_setting(effort, sent):
    from llm import client

    calls = []

    def create(**kwargs):
        calls.append(kwargs)
        return SimpleNamespace(choices=[SimpleNamespace(message=SimpleNamespace(content="ok"))])

    with (
        patch.object(client, "LLM_PROVIDER", "openai"),
        patch.object(client, "OPENAI_REASONING_EFFORT", effort),
        patch.object(client, "init_llm_client", return_value=None),
        patch.object(client, "llm_client", SimpleNamespace(
            chat=SimpleNamespace(completions=SimpleNamespace(create=create)))),
    ):
        assert client.remote_llm_messages_query(MESSAGES, json_output=False) == "ok"
    assert len(calls) == 1
    assert calls[0].get("reasoning_effort") == sent
    assert ("reasoning_effort" in calls[0]) == (sent is not None)


@pytest.mark.parametrize("stream", [False, True])
@pytest.mark.parametrize("think, context, expected_think, expected_ctx", [
    ("model_default", "", None, None),
    ("off", "", False, None),
    ("on", "16384", True, 16384),
    ("model_default", "   ", None, None),
    ("", "", None, None),
    ("   ", "4096", None, 4096),
    (" on ", "", True, None),
    ("off", " 1 ", False, 1),
])
def test_ollama_request_carries_the_think_and_context_settings(think, context, expected_think, expected_ctx, stream):
    from llm import client

    calls = []

    def post(_url, **kwargs):
        calls.append(kwargs)
        data = {"message": {"content": "ok"}, "done": True}
        return SimpleNamespace(raise_for_status=lambda: None, json=lambda: data,
                               iter_lines=lambda: [json.dumps(data)], close=lambda: None)

    with (
        patch.object(client, "LLM_PROVIDER", "local"),
        patch.object(client, "LOCAL_LLM_TYPE", "ollama"),
        patch.object(client, "LOCAL_LLM_OLLAMA_THINK", think),
        patch.object(client, "LOCAL_LLM_OLLAMA_CONTEXT", context),
        patch.object(client.requests, "post", side_effect=post),
    ):
        deltas = []
        assert client.remote_llm_messages_query(
            MESSAGES, json_output=False, on_text=deltas.append if stream else None,
        ) == "ok"
    assert deltas == (["ok"] if stream else [])
    payload = calls[0]["json"]
    assert payload["stream"] is stream
    assert payload.get("think") == expected_think
    assert ("think" in payload) == (expected_think is not None)
    assert payload["options"].get("num_ctx") == expected_ctx
    assert ("num_ctx" in payload["options"]) == (expected_ctx is not None)


@pytest.mark.parametrize("context", ["1.5", "1e3", "0", "-1", "1_000", "abc"])
def test_invalid_ollama_context_is_rejected_before_dispatch(context):
    from llm import client

    with (
        patch.object(client, "LLM_PROVIDER", "local"),
        patch.object(client, "LOCAL_LLM_TYPE", "ollama"),
        patch.object(client, "LOCAL_LLM_OLLAMA_CONTEXT", context),
        patch.object(client.requests, "post") as post,
    ):
        with pytest.raises(ValueError, match="LOCAL_LLM_OLLAMA_CONTEXT"):
            client.remote_llm_messages_query(MESSAGES)
        post.assert_not_called()


@pytest.mark.parametrize("think", ["true", "ON", "1", "enabled"])
def test_invalid_ollama_think_cannot_silently_disable_thinking(think):
    from llm import client

    with (
        patch.object(client, "LLM_PROVIDER", "local"),
        patch.object(client, "LOCAL_LLM_TYPE", "ollama"),
        patch.object(client, "LOCAL_LLM_OLLAMA_THINK", think),
        patch.object(client.requests, "post") as post,
    ):
        with pytest.raises(ValueError, match="LOCAL_LLM_OLLAMA_THINK"):
            client.remote_llm_messages_query(MESSAGES)
        post.assert_not_called()


def test_openai_planner_shares_effort_but_sealed_role_keeps_its_profile(monkeypatch):
    from llm import client

    calls = []

    def create(**kwargs):
        calls.append(kwargs)
        return SimpleNamespace(choices=[SimpleNamespace(message=SimpleNamespace(content="{}"))])

    monkeypatch.setattr(client, "LLM_PROVIDER", "openai")
    monkeypatch.setattr(client, "OPENAI_REASONING_EFFORT", "high")
    monkeypatch.setattr(client, "LOCAL_LLM_OLLAMA_CONTEXT", "invalid")
    monkeypatch.setattr(client, "llm_client", SimpleNamespace(
        chat=SimpleNamespace(completions=SimpleNamespace(create=create))))
    profile = {
        "model": "role", "stream": False, "response_format": {"type": "json_object"},
        "max_completion_tokens": 64, "reasoning_effort": "minimal", "prompt_cache_options": {},
    }
    client.remote_llm_messages_query(MESSAGES, model="planner", json_output=True)
    client.remote_llm_messages_query(MESSAGES, model="role", json_output=True, role_request_profile=profile)
    assert [(c["model"], c["reasoning_effort"]) for c in calls] == [("planner", "high"), ("role", "minimal")]
    assert all(c["response_format"] == {"type": "json_object"} for c in calls)
