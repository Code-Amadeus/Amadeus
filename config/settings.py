"""
统一配置入口。

优先级（从高到低）：
  1. 真实环境变量（系统 / 进程注入）
  2. 项目根目录 .env 文件
  3. 本文件中定义的默认值

敏感信息（API Key、Token、本机路径）应写在 .env 中，
不要提交 .env 到版本库（已在 .gitignore 中排除）。
"""

import os
import platform
import warnings
from pathlib import Path

from config.environment import load_project_environment
from config.catalog import configuration_field, configuration_groups, option_values, read_catalog_environment

# 加载项目根目录的 .env
_ROOT = Path(__file__).resolve().parent.parent
_ENV = load_project_environment(_ROOT)
# Static declarations load before computed defaults and owner normalization.
# BEGIN GENERATED CATALOG BINDINGS
# Generated from config/catalog/**/*.json. Run npm run generate:config; do not edit.
_catalog_values = read_catalog_environment(_ENV)
AMADEUS_CHARACTER_ID: str = _catalog_values["AMADEUS_CHARACTER_ID"]
AMADEUS_MAIN_CHAT_CHARACTER_PROMPT_JA: str = _catalog_values["AMADEUS_MAIN_CHAT_CHARACTER_PROMPT_JA"]
AUIP_INTERACTION_ENABLED: bool = _catalog_values["AUIP_INTERACTION_ENABLED"]
AUIP_ARTIFACT_STYLE_ENABLED: bool = _catalog_values["AUIP_ARTIFACT_STYLE_ENABLED"]
VTS_ENABLED: bool = _catalog_values["VTS_ENABLED"]
VTS_WS_URL: str = _catalog_values["VTS_WS_URL"]
VTS_TOKEN_FILE: str = _catalog_values["VTS_TOKEN_FILE"]
AMADEUS_MEMORY_USE_ENABLED: bool = _catalog_values["AMADEUS_MEMORY_USE_ENABLED"]
AMADEUS_MEMORY_EXTRACTION_ENABLED: bool = _catalog_values["AMADEUS_MEMORY_EXTRACTION_ENABLED"]
GRAPHICS_PROFILE: str = _catalog_values["GRAPHICS_PROFILE"]
RENDER_MAX_FPS: int = _catalog_values["RENDER_MAX_FPS"]
RENDER_MAX_RESOLUTION: float = _catalog_values["RENDER_MAX_RESOLUTION"]
RENDER_POSE_FADE_MS: int = _catalog_values["RENDER_POSE_FADE_MS"]
RENDER_POSE_RELEASE_REVERSE: bool = _catalog_values["RENDER_POSE_RELEASE_REVERSE"]
RENDER_FRAME_SOURCE: str = _catalog_values["RENDER_FRAME_SOURCE"]
RENDER_FRAME_BUDGET_MIB: str = _catalog_values["RENDER_FRAME_BUDGET_MIB"]
RENDER_BC7_CACHE: bool = _catalog_values["RENDER_BC7_CACHE"]
ANTHROPIC_API_KEY: str = _catalog_values["ANTHROPIC_API_KEY"]
ANTHROPIC_BASE_URL: str = _catalog_values["ANTHROPIC_BASE_URL"]
ANTHROPIC_MODEL_NAME: str = _catalog_values["ANTHROPIC_MODEL_NAME"]
ANTHROPIC_EFFORT: str = _catalog_values["ANTHROPIC_EFFORT"]
BEDROCK_AUTH_MODE: str = _catalog_values["BEDROCK_AUTH_MODE"]
AWS_BEARER_TOKEN_BEDROCK: str = _catalog_values["AWS_BEARER_TOKEN_BEDROCK"]
AWS_BEDROCK_REGION: str = _catalog_values["AWS_BEDROCK_REGION"]
AWS_BEDROCK_MODEL_ID: str = _catalog_values["AWS_BEDROCK_MODEL_ID"]
AWS_BEDROCK_USE_INFERENCE_PROFILE: bool = _catalog_values["AWS_BEDROCK_USE_INFERENCE_PROFILE"]
AWS_BEDROCK_INFERENCE_PROFILE_ID: str = _catalog_values["AWS_BEDROCK_INFERENCE_PROFILE_ID"]
RAG_ENABLED: bool = _catalog_values["RAG_ENABLED"]
RAG_INDEX_DIR: str = _catalog_values["RAG_INDEX_DIR"]
RAG_TOP_K: int = _catalog_values["RAG_TOP_K"]
RAG_MAX_DISTANCE: float = _catalog_values["RAG_MAX_DISTANCE"]
COOPERATIVE_CHAT_TEMPERATURE: float = _catalog_values["COOPERATIVE_CHAT_TEMPERATURE"]
DEEPSEEK_API_KEY: str = _catalog_values["DEEPSEEK_API_KEY"]
DEEPSEEK_BASE_URL: str = _catalog_values["DEEPSEEK_BASE_URL"]
DEEPSEEK_MODEL_NAME: str = _catalog_values["DEEPSEEK_MODEL_NAME"]
GEMINI_API_KEY: str = _catalog_values["GEMINI_API_KEY"]
GEMINI_MODEL_NAME: str = _catalog_values["GEMINI_MODEL_NAME"]
LOCAL_LLM_TYPE: str = _catalog_values["LOCAL_LLM_TYPE"]
LOCAL_LLM_MODEL: str = _catalog_values["LOCAL_LLM_MODEL"]
LOCAL_LLM_LAUNCH_MODE: str = _catalog_values["LOCAL_LLM_LAUNCH_MODE"]
LOCAL_LLM_URL: str = _catalog_values["LOCAL_LLM_URL"]
LOCAL_LLM_CLI_PATH: str = _catalog_values["LOCAL_LLM_CLI_PATH"]
LOCAL_LLM_CLI_MODEL_PATH: str = _catalog_values["LOCAL_LLM_CLI_MODEL_PATH"]
LOCAL_LLM_CLI_CONTEXT: str = _catalog_values["LOCAL_LLM_CLI_CONTEXT"]
LOCAL_LLM_CLI_THREADS: str = _catalog_values["LOCAL_LLM_CLI_THREADS"]
LOCAL_LLM_CLI_NGL: str = _catalog_values["LOCAL_LLM_CLI_NGL"]
LOCAL_LLM_CUDA_VISIBLE_DEVICES: str = _catalog_values["LOCAL_LLM_CUDA_VISIBLE_DEVICES"]
LOCAL_LLM_LM_STUDIO_URL: str = _catalog_values["LOCAL_LLM_LM_STUDIO_URL"]
LOCAL_LLM_OLLAMA_URL: str = _catalog_values["LOCAL_LLM_OLLAMA_URL"]
LOCAL_LLM_OLLAMA_THINK: str = _catalog_values["LOCAL_LLM_OLLAMA_THINK"]
LOCAL_LLM_OLLAMA_CONTEXT: str = _catalog_values["LOCAL_LLM_OLLAMA_CONTEXT"]
OPENAI_API_KEY: str = _catalog_values["OPENAI_API_KEY"]
OPENAI_BASE_URL: str = _catalog_values["OPENAI_BASE_URL"]
OPENAI_MODEL_NAME: str = _catalog_values["OPENAI_MODEL_NAME"]
OPENAI_REASONING_EFFORT: str = _catalog_values["OPENAI_REASONING_EFFORT"]
LLM_PROVIDER: str = _catalog_values["LLM_PROVIDER"]
AMADEUS_SUBTITLE_TRANSLATE_REASONING_EFFORT: str = _catalog_values["AMADEUS_SUBTITLE_TRANSLATE_REASONING_EFFORT"]
CODEX_APP_SERVER_CODEX_BIN: str = _catalog_values["CODEX_APP_SERVER_CODEX_BIN"]
CODEX_APP_SERVER_AUTH_MODE: str = _catalog_values["CODEX_APP_SERVER_AUTH_MODE"]
CODEX_APP_SERVER_MODEL_PROVIDER: str = _catalog_values["CODEX_APP_SERVER_MODEL_PROVIDER"]
CODEX_APP_SERVER_REASONING_EFFORT: str = _catalog_values["CODEX_APP_SERVER_REASONING_EFFORT"]
CODEX_APP_SERVER_SERVICE_TIER: str = _catalog_values["CODEX_APP_SERVER_SERVICE_TIER"]
DIRECT_CODEX_CLI_PATH: str = _catalog_values["DIRECT_CODEX_CLI_PATH"]
CODEX_APP_SERVER_CHATGPT_MODEL: str = _catalog_values["CODEX_APP_SERVER_CHATGPT_MODEL"]
OPENCLAW_BASE_URL: str = _catalog_values["OPENCLAW_BASE_URL"]
OPENCLAW_GATEWAY_TOKEN: str = _catalog_values["OPENCLAW_GATEWAY_TOKEN"]
OPENCLAW_PROJECT_DIR: str = _catalog_values["OPENCLAW_PROJECT_DIR"]
PI_PROVIDER_ENABLED: bool = _catalog_values["PI_PROVIDER_ENABLED"]
PI_NODE_PATH: str = _catalog_values["PI_NODE_PATH"]
PI_AGENT_DIR: str = _catalog_values["PI_AGENT_DIR"]
PI_MODEL_PROVIDER: str = _catalog_values["PI_MODEL_PROVIDER"]
WORK_PERMISSION_AUTO_APPROVE: bool = _catalog_values["WORK_PERMISSION_AUTO_APPROVE"]
WORK_CODING_PROVIDER: str = _catalog_values["WORK_CODING_PROVIDER"]
WORK_EXECUTION_PROVIDER: str = _catalog_values["WORK_EXECUTION_PROVIDER"]
AUIP_ACTION_PROVIDER: str = _catalog_values["AUIP_ACTION_PROVIDER"]
AUIP_ACTION_MODEL: str = _catalog_values["AUIP_ACTION_MODEL"]
AUIP_ACTION_REASONING_EFFORT: str = _catalog_values["AUIP_ACTION_REASONING_EFFORT"]
AUIP_ACTION_SERVICE_TIER: str = _catalog_values["AUIP_ACTION_SERVICE_TIER"]
AUIP_NARRATION_PROVIDER: str = _catalog_values["AUIP_NARRATION_PROVIDER"]
AUIP_NARRATION_MODEL: str = _catalog_values["AUIP_NARRATION_MODEL"]
WORK_OBSERVER_PROVIDER: str = _catalog_values["WORK_OBSERVER_PROVIDER"]
WORK_OBSERVER_MODEL: str = _catalog_values["WORK_OBSERVER_MODEL"]
COOPERATIVE_WORK_PLANNER_MODEL: str = _catalog_values["COOPERATIVE_WORK_PLANNER_MODEL"]
FISH_TTS_WS_URL: str = _catalog_values["FISH_TTS_WS_URL"]
FISH_TTS_API_KEY: str = _catalog_values["FISH_TTS_API_KEY"]
FISH_TTS_MODEL: str = _catalog_values["FISH_TTS_MODEL"]
FISH_TTS_REFERENCE_ID: str = _catalog_values["FISH_TTS_REFERENCE_ID"]
FISH_TTS_LATENCY: str = _catalog_values["FISH_TTS_LATENCY"]
TTS_VOICE_PROFILE: str = _catalog_values["TTS_VOICE_PROFILE"]
TTS_DEVICE: str = _catalog_values["TTS_DEVICE"]
TTS_GPT_MODEL_PATH: str = _catalog_values["TTS_GPT_MODEL_PATH"]
TTS_SOVITS_MODEL_PATH: str = _catalog_values["TTS_SOVITS_MODEL_PATH"]
MIMO_TTS_BASE_URL: str = _catalog_values["MIMO_TTS_BASE_URL"]
MIMO_TTS_API_KEY: str = _catalog_values["MIMO_TTS_API_KEY"]
MIMO_TTS_MODEL: str = _catalog_values["MIMO_TTS_MODEL"]
MIMO_TTS_VOICE: str = _catalog_values["MIMO_TTS_VOICE"]
TTS_API_BASE_URL: str = _catalog_values["TTS_API_BASE_URL"]
TTS_API_KEY: str = _catalog_values["TTS_API_KEY"]
TTS_API_MODEL: str = _catalog_values["TTS_API_MODEL"]
TTS_API_VOICE: str = _catalog_values["TTS_API_VOICE"]
TTS_API_STREAM_PROTOCOL: str = _catalog_values["TTS_API_STREAM_PROTOCOL"]
EXP_TTS_MAX_CONCURRENCY: int = _catalog_values["EXP_TTS_MAX_CONCURRENCY"]
TTS_OUTPUT_LANGUAGE: str = _catalog_values["TTS_OUTPUT_LANGUAGE"]
TTS_BACKEND: str = _catalog_values["TTS_BACKEND"]
AEC_REALTIME_ENABLED: bool = _catalog_values["AEC_REALTIME_ENABLED"]
AEC_REALTIME_BARGE_IN: bool = _catalog_values["AEC_REALTIME_BARGE_IN"]
AEC_REALTIME_DELAY_MS: float = _catalog_values["AEC_REALTIME_DELAY_MS"]
ASR_API_BASE_URL: str = _catalog_values["ASR_API_BASE_URL"]
ASR_API_KEY: str = _catalog_values["ASR_API_KEY"]
ASR_API_MODEL: str = _catalog_values["ASR_API_MODEL"]
ASR_BACKEND: str = _catalog_values["ASR_BACKEND"]
ASR_LANGUAGE: str = _catalog_values["ASR_LANGUAGE"]
ASR_CONTEXT: str = _catalog_values["ASR_CONTEXT"]
QWEN3_ASR_MODEL_PATH: str = _catalog_values["QWEN3_ASR_MODEL_PATH"]
QWEN3_ASR_DEVICE: str = _catalog_values["QWEN3_ASR_DEVICE"]
QWEN3_ASR_REQUIRE_CUDA: bool = _catalog_values["QWEN3_ASR_REQUIRE_CUDA"]
QWEN3_ASR_CUDA_GRAPH: bool = _catalog_values["QWEN3_ASR_CUDA_GRAPH"]
QWEN3_ASR_FLASH_ATTN: bool = _catalog_values["QWEN3_ASR_FLASH_ATTN"]
MICROPHONE_DEVICE_INDEX: int = _catalog_values["MICROPHONE_DEVICE_INDEX"]
MICROPHONE_PREFERRED_NAME: str = _catalog_values["MICROPHONE_PREFERRED_NAME"]
ASR_LISTEN_TIMEOUT_SECONDS: float = _catalog_values["ASR_LISTEN_TIMEOUT_SECONDS"]
ASR_VAD_SILENCE_MS: int = _catalog_values["ASR_VAD_SILENCE_MS"]
ENABLE_EXPERIMENTAL_V3_EMOTION_ROUTING: bool = _catalog_values["ENABLE_EXPERIMENTAL_V3_EMOTION_ROUTING"]
ENABLE_JAPANESE_USER_DICTIONARY: bool = _catalog_values["ENABLE_JAPANESE_USER_DICTIONARY"]
ENABLE_JAPANESE_CONTEXT_READING: bool = _catalog_values["ENABLE_JAPANESE_CONTEXT_READING"]
TTS_REF_AUDIO_JA: str = _catalog_values["TTS_REF_AUDIO_JA"]
TTS_REF_TEXT_JA: str = _catalog_values["TTS_REF_TEXT_JA"]
TTS_REF_AUDIO_EN: str = _catalog_values["TTS_REF_AUDIO_EN"]
TTS_REF_TEXT_EN: str = _catalog_values["TTS_REF_TEXT_EN"]
WAKE_ENABLED: bool = _catalog_values["WAKE_ENABLED"]
WAKE_PHRASES: str = _catalog_values["WAKE_PHRASES"]
WAKE_AUTO_SEND_TO_CHAT: bool = _catalog_values["WAKE_AUTO_SEND_TO_CHAT"]
WAKE_ASR_BACKEND: str = _catalog_values["WAKE_ASR_BACKEND"]
WAKE_SENSEVOICE_LANGUAGES: str = _catalog_values["WAKE_SENSEVOICE_LANGUAGES"]
SENSEVOICE_LANGUAGE: str = _catalog_values["SENSEVOICE_LANGUAGE"]
SENSEVOICE_MODEL_PATH: str = _catalog_values["SENSEVOICE_MODEL_PATH"]
del _catalog_values
# END GENERATED CATALOG BINDINGS

# ---------------------------------------------------------------------------
# 工具函数
# ---------------------------------------------------------------------------

def _bool(key: str, default: bool, *, aliases: tuple[str, ...] = ()) -> bool:
    return _ENV.boolean(key, default, aliases=aliases)


def _int(key: str, default: int, *, aliases: tuple[str, ...] = ()) -> int:
    return _ENV.integer(key, default, aliases=aliases)


def _float(key: str, default: float, *, aliases: tuple[str, ...] = ()) -> float:
    return _ENV.number(key, default, aliases=aliases)


def _str(key: str, default: str = "", *, aliases: tuple[str, ...] = ()) -> str:
    return _ENV.string(key, default, aliases=aliases)


def _secret(key: str, default: str = "", *, aliases: tuple[str, ...] = ()) -> str:
    """API keys/tokens: tolerate accidental surrounding quotes/whitespace from .env edits."""
    return _ENV.secret(key, default, aliases=aliases)


def declared_environment_fields():
    """Return the schema discovered while this compatibility facade was built."""

    return _ENV.fields()


# Model-visible assistant history may deliberately retain none, only
# non-neutral, or every EMO tag. This never changes the GUI/TTS projection.
EMO_HISTORY_POLICIES = frozenset({"strip", "expressive_only", "preserve"})
EMO_HISTORY_POLICY = _str("EMO_HISTORY_POLICY", "strip").strip().lower()
if EMO_HISTORY_POLICY not in EMO_HISTORY_POLICIES:
    raise ValueError(
        "EMO_HISTORY_POLICY must be one of "
        + ", ".join(sorted(EMO_HISTORY_POLICIES))
        + f"; observed {EMO_HISTORY_POLICY!r}"
    )


# Pending-turn gates share one timeout so TTS, visible completion, and history
# cannot disagree about whether an undecided speculative turn is still viable.
PENDING_TURN_GATE_TIMEOUT_S = _float("PENDING_TURN_GATE_TIMEOUT_S", 8.0)
EVENT_BUS_SLOW_CALLBACK_S = _float("EVENT_BUS_SLOW_CALLBACK_S", 1.0)
# Durable logs retain runtime structure but not user-derived text unless a
# local operator explicitly enables diagnostic content capture.
LOG_USER_CONTENT = _bool("LOG_USER_CONTENT", False)
# ===========================================================================
# Main Chat LLM routing — remote DeepSeek first-release baseline
# ===========================================================================
CHARACTER_ID = AMADEUS_CHARACTER_ID
# User-created role data is local state; packaged characters remain read-only.
CHARACTER_DIR = _str("AMADEUS_CHARACTER_DIR", str(_ROOT / ".amadeus" / "characters"))
# Japanese Main Chat identity/personality only; empty uses the built-in role.
MAIN_CHAT_CHARACTER_PROMPT_JA = AMADEUS_MAIN_CHAT_CHARACTER_PROMPT_JA

LLM_PROVIDER = LLM_PROVIDER.strip().lower()
LLM_PROVIDERS = frozenset(
    option_values(configuration_groups()["profile"]["config"]["LLM_PROVIDER"])
)
if LLM_PROVIDER not in LLM_PROVIDERS:
    raise ValueError(
        "LLM_PROVIDER must be one of "
        + ", ".join(sorted(LLM_PROVIDERS))
        + f"; observed {LLM_PROVIDER!r}"
    )



# ===========================================================================
# LLM 提供商 — OpenAI / GPT
# ===========================================================================



# ===========================================================================
# LLM 提供商 — Gemini
# ===========================================================================


# ===========================================================================
# LLM 提供商 — AWS Bedrock
# ===========================================================================
AWS_BEDROCK_BEARER_TOKEN        = AWS_BEARER_TOKEN_BEDROCK
AWS_BEDROCK_AUTH_MODE           = BEDROCK_AUTH_MODE.strip().lower()  # auto | boto3 | bearer




AWS_BEDROCK_USE_CACHE           = _bool("AWS_BEDROCK_USE_CACHE", True)
AWS_BEDROCK_CACHE_TTL           = _int("AWS_BEDROCK_CACHE_TTL", 3600)
AWS_BEDROCK_CONNECTION_POOL_SIZE = _int("AWS_BEDROCK_CONNECTION_POOL_SIZE", 10)
AWS_BEDROCK_MAX_KEEPALIVE       = _int("AWS_BEDROCK_MAX_KEEPALIVE", 5)
AWS_BEDROCK_KEEPALIVE_EXPIRY    = _float("AWS_BEDROCK_KEEPALIVE_EXPIRY", 60.0)
# 由 region 动态拼接，不需要单独配置
AWS_BEDROCK_ENDPOINT = f"https://bedrock-runtime.{AWS_BEDROCK_REGION}.amazonaws.com"

# ===========================================================================
# 可选本地 LLM（pure-local profile 内默认 llama.cpp server）
# ===========================================================================
_LEGACY_USE_LOCAL_LLM = _bool("USE_LOCAL_LLM", False)
# Compatibility projection only. LLM_PROVIDER is the sole routing authority.
USE_LOCAL_LLM     = LLM_PROVIDER == "local"
LOCAL_LLM_TYPES = frozenset(option_values(configuration_groups()["local"]["config"]["LOCAL_LLM_TYPE"]))
LOCAL_LLM_TYPE    = LOCAL_LLM_TYPE.strip().lower()
if LOCAL_LLM_TYPE not in LOCAL_LLM_TYPES:
    raise ValueError(
        "LOCAL_LLM_TYPE must be one of "
        + ", ".join(sorted(LOCAL_LLM_TYPES))
        + f"; observed {LOCAL_LLM_TYPE!r}"
    )
LOCAL_LLM_LAUNCH_MODES = frozenset(option_values(configuration_groups()["local"]["config"]["LOCAL_LLM_LAUNCH_MODE"]))
LOCAL_LLM_LAUNCH_MODE = LOCAL_LLM_LAUNCH_MODE.strip().lower()
if LOCAL_LLM_LAUNCH_MODE not in LOCAL_LLM_LAUNCH_MODES:
    raise ValueError(
        "LOCAL_LLM_LAUNCH_MODE must be external or managed; "
        f"observed {LOCAL_LLM_LAUNCH_MODE!r}"
    )




# Compatibility export for callers that have not moved to the explicit name.
LM_STUDIO_URL = LOCAL_LLM_LM_STUDIO_URL

# Hybrid's local head is deliberately an OpenAI-compatible endpoint rather
# than a selectable pure-local backend. Defaults preserve existing setups.
HYBRID_LOCAL_LLM_URL = read_catalog_environment(_ENV, computed_defaults={"HYBRID_LOCAL_LLM_URL": LOCAL_LLM_URL})["HYBRID_LOCAL_LLM_URL"]
HYBRID_LOCAL_LLM_MODEL = read_catalog_environment(_ENV, computed_defaults={"HYBRID_LOCAL_LLM_MODEL": LOCAL_LLM_MODEL})["HYBRID_LOCAL_LLM_MODEL"]

# llama-server 可执行文件路径（本机绝对路径，写在 .env 中）

# llama-cli / llama-server 启动参数（各关键值可独立通过 .env 覆盖）
_LLM_MODEL_FILE    = LOCAL_LLM_CLI_MODEL_PATH        # .gguf 模型文件完整路径
LOCAL_LLM_MODEL_PATH = _LLM_MODEL_FILE
_LLM_PORT          = _str("LOCAL_LLM_CLI_PORT",         "8080")
_LLM_THREADS       = LOCAL_LLM_CLI_THREADS
# Shared CLI/Hybrid defaults remain 4k. Only the managed pure-local profile
# needs the larger Cooperative prompt budget; explicit values apply to both.
_LLM_CONTEXT       = LOCAL_LLM_CLI_CONTEXT
LOCAL_LLM_SERVER_CONTEXT = (
    _LLM_CONTEXT if _ENV.configured("LOCAL_LLM_CLI_CONTEXT") else "16384"
)
_LLM_NGL           = LOCAL_LLM_CLI_NGL  # GPU 层数，99 = 全 GPU
_LLM_UBATCH        = _str("LOCAL_LLM_CLI_UBATCH_SIZE",  "512")
_LLM_BATCH         = _str("LOCAL_LLM_CLI_BATCH_SIZE",   "2048")
_LLM_TENSOR_SPLIT  = _str("LOCAL_LLM_CLI_TENSOR_SPLIT", "")    # 多卡分割比例（留空 = 不分卡）

# llama-server 进程的 CUDA 可见性。默认留空以适配单 GPU 和 CPU 主机；
# 多 GPU 用户可填写 nvidia-smi 序号，例如 "1"。

_LLM_CACHE_REUSE      = _str("LOCAL_LLM_CLI_CACHE_REUSE",      "256") # KV Cache 复用块数（仅 llama_server）
_LLM_REASONING_BUDGET = _str("LOCAL_LLM_CLI_REASONING_BUDGET", "0")   # 0 = 禁用 Qwen3 思维链
_LLM_N_PREDICT     = _str("LOCAL_LLM_CLI_N_PREDICT",    "512") # 单次最大生成 token（仅 cli）
_LLM_TEMP          = _str("LOCAL_LLM_CLI_TEMP",         "0.7") # 温度（仅 cli）

# cli 模式：llama-cli.exe 交互模式参数
_cli_args: list[str] = [
    "-m",            _LLM_MODEL_FILE,
    "-ngl",          _LLM_NGL,
    "--no-mmap",
    "-t",            _LLM_THREADS,
    "-c",            _LLM_CONTEXT,
    "-n",            _LLM_N_PREDICT,
    "--temp",        _LLM_TEMP,
    "--ubatch-size", _LLM_UBATCH,
    "--batch-size",  _LLM_BATCH,
    "--interactive",  # 交互模式（保持进程常驻，通过 stdin 接收问题）
    "-r", "User:",   # 反向提示：检测到 "User:" 时停止输出
]
if _LLM_TENSOR_SPLIT:
    _cli_args += ["--tensor-split", _LLM_TENSOR_SPLIT]

# llama_server 模式：llama-server.exe HTTP API 参数
_server_args: list[str] = [
    "-m",              _LLM_MODEL_FILE,
    "-ngl",            _LLM_NGL,
    "--no-mmap",
    "-t",              _LLM_THREADS,
    "-c",              _LLM_CONTEXT,
    "--ubatch-size",   _LLM_UBATCH,
    "--batch-size",    _LLM_BATCH,
    "--cache-reuse",         _LLM_CACHE_REUSE,
    "--reasoning-budget",    _LLM_REASONING_BUDGET,
    "--chat-template-kwargs", '{"enable_thinking": false}',
    "--port",                _LLM_PORT,
    "--host",                "127.0.0.1",
    "-a",              LOCAL_LLM_MODEL,
]
if _LLM_TENSOR_SPLIT:
    _server_args += ["--tensor-split", _LLM_TENSOR_SPLIT]

LOCAL_LLM_SERVER_ARGS: list[str] = _server_args
LOCAL_LLM_CLI_ARGS: list[str] = _cli_args if LOCAL_LLM_TYPE == "cli" else LOCAL_LLM_SERVER_ARGS

FIRST_SENTENCE_AUDIO_CACHE_ENABLED = _bool("FIRST_SENTENCE_AUDIO_CACHE_ENABLED", True)
FIRST_SENTENCE_AUDIO_CACHE_DIR = _str(
    "FIRST_SENTENCE_AUDIO_CACHE_DIR",
    str(_ROOT / ".cache" / "first_sentence_audio"),
)
FIRST_SENTENCE_AUDIO_CACHE_MAX_SECONDS = _float("FIRST_SENTENCE_AUDIO_CACHE_MAX_SECONDS", 1.5)

# ===========================================================================
# Optional local retrieval for all Main Chat models (restart required).
# The retired local-only flag does not authorize sending references remotely.
# ===========================================================================




if RAG_ENABLED and (not 1 <= RAG_TOP_K <= 20 or not 0 <= RAG_MAX_DISTANCE <= 4):
    raise ValueError("RAG_TOP_K must be 1..20 and RAG_MAX_DISTANCE must be 0..4")

# ===========================================================================
# VTS（VTube Studio WebSocket）
# ===========================================================================
VTS_HEARTBEAT_ENABLED = _bool("VTS_HEARTBEAT_ENABLED", True)
VTS_RECONNECT_ENABLED = _bool("VTS_RECONNECT_ENABLED", True)

# ===========================================================================
# TTS（Amadeus 低延迟 GPT-SoVITS v3 推理；本地后端仅支持 v3 权重）
# ===========================================================================
TTS_BACKEND = TTS_BACKEND.strip().lower()
TTS_API_STREAM_PROTOCOL = TTS_API_STREAM_PROTOCOL.strip().lower()
TTS_API_TIMEOUT_SECONDS = _float("TTS_API_TIMEOUT_SECONDS", 60.0)


def _resolve_tts_device(raw_value: str) -> str:
    """
    自动选择 TTS 设备：
      - .env / 环境变量明确写了 cuda:0 / cuda:1 / mps / cpu → 直接使用
      - 未设置 / 写了 "cuda" / 写了 "auto" → Apple Silicon 返回 MPS，
        Intel macOS 返回 CPU，其他平台返回 cuda:0

    本地 LLM 的 endpoint 并不能证明它占用了哪张 GPU；多 GPU 分配必须由
    TTS_DEVICE 与 LOCAL_LLM_CUDA_VISIBLE_DEVICES 分别显式声明。
    """
    raw = raw_value.strip()
    if TTS_BACKEND != "gpt_sovits":
        if TTS_BACKEND == "openai_compatible":
            return "remote"
        return "disabled" if TTS_BACKEND == "disabled" else "external"
    if raw and raw not in ("cuda", "auto"):
        return raw

    if platform.system() == "Darwin":
        device = "mps" if platform.machine().lower() == "arm64" else "cpu"
    else:
        device = "cuda:0"
    # GPT-SoVITS/BigVGAN still reads TTS_DEVICE directly from the process
    # environment, so this compatibility write is part of the current contract.
    os.environ["TTS_DEVICE"] = device
    print(f"[TTS] auto device: device={device}")
    return device


TTS_DEVICE = _resolve_tts_device(TTS_DEVICE)

_TTS_VOICE_PROFILE_PATHS = {
    "kurisu_v3": (
        "assets/models/gpt-sovits/weights/gpt/v3/xxx-e15.ckpt",
        "assets/models/gpt-sovits/weights/sovits/v3/xxx_e2_s174_l32.pth",
    ),
    "kurisu_v2pro": (
        "assets/models/gpt-sovits/weights/gpt/v2Pro/kurisu_v2pro-e15.ckpt",
        "assets/models/gpt-sovits/weights/sovits/v2Pro/kurisu_v2pro.pth",
    ),
}


def _resolve_tts_voice_paths(profile: str, gpt_path: str, sovits_path: str) -> tuple[str, str]:
    selected = str(profile or "custom").strip().lower()
    if selected == "custom":
        return str(gpt_path or "").strip(), str(sovits_path or "").strip()
    try:
        return _TTS_VOICE_PROFILE_PATHS[selected]
    except KeyError as exc:
        supported = ", ".join(("custom", *_TTS_VOICE_PROFILE_PATHS))
        raise ValueError(f"Unsupported TTS_VOICE_PROFILE={profile!r}; expected one of {supported}") from exc


# A named profile keeps compatible GPT/SoVITS pairs atomic. `custom` preserves
# existing installations that provide explicit relative or absolute paths.
TTS_VOICE_PROFILE = TTS_VOICE_PROFILE.strip().lower()
TTS_GPT_MODEL_PATH, TTS_SOVITS_MODEL_PATH = _resolve_tts_voice_paths(
    TTS_VOICE_PROFILE,
    TTS_GPT_MODEL_PATH,
    TTS_SOVITS_MODEL_PATH,
)

# 输出语言："日文" | "英文"（对应 dict_language 中的键名）
# 切换此项即可在日文 LoRA 管线和英文 base 管线之间手动选择

# 日文管线参考音频 / 文本


# 英文管线参考音频 / 文本（请在 .env 中填写对应的英文参考文字）


# 调度器合并相邻句子时是否受播放余量预算约束。
TTS_DEADLINE_AGGREGATION = _bool("TTS_DEADLINE_AGGREGATION", True)
TTS_COVER_SAFETY_MARGIN_SEC = _float("TTS_COVER_SAFETY_MARGIN_SEC", 1.5)
TTS_RTF_INITIAL = _float("TTS_RTF_INITIAL", 0.6)
# 估算生成音频时长的初始常数；日语约 7.5 字/秒，可按实测调整。
TTS_CHARS_PER_SEC = _float("TTS_CHARS_PER_SEC", 7.5)
SEGMENT_CHAR_LIMIT           = _int("SEGMENT_CHAR_LIMIT", 140)
USE_EXPERIMENTAL_TTS_STREAM  = _bool("USE_EXPERIMENTAL_TTS_STREAM", True)
USE_FIRST_SENTENCE_SPRINT    = _bool("USE_FIRST_SENTENCE_SPRINT", False)
DISPLAY_FALLBACK_WINDOW_SEC  = _float("DISPLAY_FALLBACK_WINDOW_SEC", 1.5)
PLAYBACK_PREWARM_AUDIO       = _bool("PLAYBACK_PREWARM_AUDIO", True)
PLAYBACK_PREWARM_SAMPLE_RATE = _int("PLAYBACK_PREWARM_SAMPLE_RATE", 24000)
PLAYBACK_PREWARM_SILENCE_MS  = _int("PLAYBACK_PREWARM_SILENCE_MS", 80)
# 为 True 时：main 会把 tts / tts_inference / PlaybackManager 等 logger 调到 DEBUG，
# 并设置 TTS_STREAM_SYNC_TIMING=1（v3 流式每块 CFM/BigVGAN 毫秒 + cuda sync）
TTS_DIAG_VERBOSE             = _bool("TTS_DIAG_VERBOSE", False)
# Optional T2S FlashAttention2 KV-cache decode path. Default off: the SDPA
# static-KV/CUDA-Graph path remains the production baseline unless explicitly
# enabled for benchmarking.
TTS_T2S_FLASH_ATTN           = _str("TTS_T2S_FLASH_ATTN", "auto").strip().lower()
TTS_T2S_FLASH_ATTN_MODE      = _str("TTS_T2S_FLASH_ATTN_MODE", "valid").strip().lower()
# 首句更早切分：仅首句；累计可见字符（strip 后长度）≥此值且仍未遇到句末标点时，强制送 TTS。
# 0 = 关闭，行为与原先「仅靠标点切首句」一致。试跑可设 14～22；过短易切碎，过长收益小。
FIRST_SENTENCE_EARLY_CUT_CHARS = _int("FIRST_SENTENCE_EARLY_CUT_CHARS", 11)

# ===========================================================================
# VAD（Voice Activity Detection）
# ===========================================================================
# 说话结束判定：静音持续多少 ms 后才认为用户停止说话（默认 600ms，避免自然停顿误触发）
VAD_HANGOVER_MS      = _int("VAD_HANGOVER_MS", 600)
# 声音检测能量阈值（超过此值 = 开始说话，低于 vad_lower = 静音）
VAD_ENERGY_THRESHOLD = _int("VAD_ENERGY_THRESHOLD", 600)

# ===========================================================================
# ASR 设置
# ===========================================================================
# Conversation recognizer. Wake recognition has its own WAKE_ASR_BACKEND and
# may run alongside this backend on the shared microphone service.


QWEN3_ASR_DEVICE = QWEN3_ASR_DEVICE.strip().lower()
if QWEN3_ASR_DEVICE in {"cuda:0", "gpu"}:
    QWEN3_ASR_DEVICE = "cuda"
if QWEN3_ASR_DEVICE not in option_values(configuration_field("QWEN3_ASR_DEVICE")):
    raise ValueError(
        "QWEN3_ASR_DEVICE must be auto, cpu, or cuda; "
        f"observed {QWEN3_ASR_DEVICE!r}"
    )

# Qwen3-ASR context：作为 system prompt 注入，用于偏置混合中英文识别
# 填入领域热词和指令；SenseVoice 后端会忽略此项


ASR_API_TIMEOUT_SECONDS = _float("ASR_API_TIMEOUT_SECONDS", 45.0)
# Qwen3-ASR stays in VRAM this long after the last conversation activity. A wake
# session (continuous voice too, when the wake word is enabled) then returns to
# wake standby. An in-process model moves to RAM and comes back on the next
# wake or speech start; other backends unload.
ASR_IDLE_UNLOAD_SECONDS = _float("ASR_IDLE_UNLOAD_SECONDS", 180.0)
# After a model has moved to RAM and listening has stopped, seconds before it is
# unloaded from RAM as well. 0 keeps it in RAM until the backend exits.
ASR_RAM_UNLOAD_SECONDS = _float("ASR_RAM_UNLOAD_SECONDS", 0.0)
ASR_TURN_COMPLETE_TIMEOUT_SECONDS = _float("ASR_TURN_COMPLETE_TIMEOUT_SECONDS", 45.0)
ASR_ECHO_TAIL_GUARD_MS = _float("ASR_ECHO_TAIL_GUARD_MS", 650.0)
ASR_VAD_THRESHOLD = _float("ASR_VAD_THRESHOLD", 0.45)

ASR_SPEECH_PAD_MS = _int("ASR_SPEECH_PAD_MS", 60)
ASR_MIN_SPEECH_MS = _int("ASR_MIN_SPEECH_MS", 150)
ASR_MAX_SPEECH_SECONDS = _float("ASR_MAX_SPEECH_SECONDS", 30.0)

ASR_PREROLL_MS = _int("ASR_PREROLL_MS", 500)
ASR_ENERGY_END_RMS = _float("ASR_ENERGY_END_RMS", 0.008)
# 能量端点回退（无 vad 梯级时）：语音起始阈值，需高于结束阈值形成迟滞
ASR_ENERGY_START_RMS = _float("ASR_ENERGY_START_RMS", 0.02)
ASR_ENERGY_END_MS = _int("ASR_ENERGY_END_MS", 450)
# Recovery watchdog while a post-barge-in capture still lacks ownership from
# its fresh Conversation VAD iterator.  This is not the user's speech limit;
# after VAD takeover, ASR_MAX_SPEECH_SECONDS is the absolute bound.
ASR_HANDOFF_MAX_CAPTURE_SECONDS = _float("ASR_HANDOFF_MAX_CAPTURE_SECONDS", 5.0)
# 两段式投机端点：短静音（下值）先把已捕获音频提交给 ASR 后端并行转写，
# 长静音（ASR_VAD_SILENCE_MS / ASR_ENERGY_END_MS）确认端点后若说话未恢复
# 则直接复用投机结果，把转写延迟隐藏进尾静音等待里。
ASR_SPECULATIVE_TRANSCRIBE = _bool("ASR_SPECULATIVE_TRANSCRIBE", True)
ASR_SPECULATIVE_END_MS = _int("ASR_SPECULATIVE_END_MS", 160)
# 投机 LLM 启动（切片 D2）：投机转写文本一就绪即以 pending 轮发起 LLM，
# 端点确认且文本一致时放行 TTS，否则静默作废。
# 仅对本地首句链路（hybrid/hybrid2/hybrid3）生效——远程单链有计费与幂等成本。
ASR_SPECULATIVE_LLM_START = _bool("ASR_SPECULATIVE_LLM_START", True)

# Global PixiJS render budget shared by the chat and wallpaper surfaces.
_GRAPHICS_FIELDS = configuration_groups()["graphics_budget"]["config"]
GRAPHICS_PROFILES = frozenset(option_values(_GRAPHICS_FIELDS["GRAPHICS_PROFILE"]))
GRAPHICS_PROFILE = GRAPHICS_PROFILE.strip().lower()
for _frame_setting in ("RENDER_FRAME_SOURCE", "RENDER_FRAME_BUDGET_MIB"):
    if globals()[_frame_setting] not in option_values(configuration_field(_frame_setting)):
        raise ValueError(f"Invalid {_frame_setting}: {globals()[_frame_setting]}")



def _resolve_graphics_profile(
    profile: str,
    custom_max_fps: int,
    custom_max_resolution: float,
) -> tuple[int, float | None]:
    if profile not in GRAPHICS_PROFILES:
        raise ValueError(
            "GRAPHICS_PROFILE must be one of "
            + ", ".join(sorted(GRAPHICS_PROFILES))
            + f"; observed {profile!r}"
        )
    for key, value in (("RENDER_MAX_FPS", custom_max_fps), ("RENDER_MAX_RESOLUTION", custom_max_resolution)):
        field = _GRAPHICS_FIELDS[key]
        if not field["min"] <= value <= field["max"]:
            raise ValueError(f"{key} must be between {field['min']} and {field['max']}")
    if profile == "standard":
        return 60, None
    if profile == "power_saving":
        return 30, 1.5
    return custom_max_fps, custom_max_resolution


RENDER_EFFECTIVE_MAX_FPS, RENDER_EFFECTIVE_MAX_RESOLUTION = _resolve_graphics_profile(
    GRAPHICS_PROFILE,
    RENDER_MAX_FPS,
    RENDER_MAX_RESOLUTION,
)
RENDER_TEXTURE_SAMPLING: bool = read_catalog_environment(
    _ENV, computed_defaults={"RENDER_TEXTURE_SAMPLING": RENDER_EFFECTIVE_MAX_FPS == 60},
)["RENDER_TEXTURE_SAMPLING"]

# Wallpaper diagnostics. keyboard_sfx.gate is a high-frequency client-side
# gate snapshot; keep it out of WARNING unless explicitly diagnosing SFX.
WALLPAPER_SFX_GATE_LOG = _bool("WALLPAPER_SFX_GATE_LOG", False)

# Wallpaper hosts (Wallpaper Engine / Lively) forward cursor moves and clicks
# into the page but swallow mouse wheel events. When enabled, a global
# low-level mouse hook forwards wheel deltas over the bridge SSE stream, but
# only while the window under the cursor is the desktop layer
# (WorkerW / Progman), so foreground apps keep their own scroll.
WALLPAPER_WHEEL_FORWARD = _bool("WALLPAPER_WHEEL_FORWARD", True)
# ===========================================================================
# 浏览器交互分支（区间 squash-merge 语义）
# ===========================================================================
# 分支入口继承的主对话历史条数（进入分支时快照，供分支执行层理解上文）
BRANCH_CHECKPOINT_MESSAGES = _int("BRANCH_CHECKPOINT_MESSAGES", 16)
# 分支关闭时：将标记区间内散落的分支轮次坍缩为一条 [BRANCH_SUMMARY] 胶囊
BRANCH_SQUASH_MERGE = _bool("BRANCH_SQUASH_MERGE", True)

# ===========================================================================
# Execution providers
# ===========================================================================
WORK_CODING_PROVIDER = WORK_CODING_PROVIDER.strip().lower()
WORK_EXECUTION_PROVIDER = WORK_EXECUTION_PROVIDER.strip().lower()
# Existing routing callers retain their names; both read the execution role.
# Legacy startup keys are migration aliases, not independent assignments.
PROVIDER_DELEGATE_DEFAULT_PROVIDER = WORK_EXECUTION_PROVIDER
# Exactly one Codex transport may own the stable ``codex`` Provider id.  The
# official persistent SDK/App Server transport is the local product default;
# the turn-scoped CLI remains an explicit compatibility transport.
CODEX_APP_SERVER_PROVIDER_ENABLED = _bool("CODEX_APP_SERVER_PROVIDER_ENABLED", True)

CODEX_APP_SERVER_AUTH_MODE = CODEX_APP_SERVER_AUTH_MODE.strip().lower()
if CODEX_APP_SERVER_AUTH_MODE not in option_values(configuration_field("CODEX_APP_SERVER_AUTH_MODE")):
    raise ValueError("CODEX_APP_SERVER_AUTH_MODE must be model_api or chatgpt")
# Provider-native execution settings belong to the Provider adapter, not to
# the user's Codex Desktop profile.  Keeping all four values explicit prevents
# an unrelated Desktop model/effort change from silently changing Amadeus work.
CODEX_APP_SERVER_MODEL_PROVIDER = CODEX_APP_SERVER_MODEL_PROVIDER.strip().lower()
_CODEX_CONNECTION_DEFAULTS = {
    "deepseek": (DEEPSEEK_BASE_URL, DEEPSEEK_MODEL_NAME, "DEEPSEEK_API_KEY"),
    "openai": (OPENAI_BASE_URL, OPENAI_MODEL_NAME, "OPENAI_API_KEY"),
}
_CODEX_PROVIDER_BASE_DEFAULT, _CODEX_MODEL_DEFAULT, _CODEX_API_KEY_ENV_DEFAULT = (
    _CODEX_CONNECTION_DEFAULTS.get(
        CODEX_APP_SERVER_MODEL_PROVIDER,
        (DEEPSEEK_BASE_URL, DEEPSEEK_MODEL_NAME, "DEEPSEEK_API_KEY"),
    )
)
CODEX_APP_SERVER_MODEL = read_catalog_environment(_ENV, computed_defaults={"CODEX_APP_SERVER_MODEL": _CODEX_MODEL_DEFAULT})["CODEX_APP_SERVER_MODEL"]
CODEX_APP_SERVER_CHATGPT_MODEL = CODEX_APP_SERVER_CHATGPT_MODEL.strip()
CODEX_APP_SERVER_REASONING_EFFORT = CODEX_APP_SERVER_REASONING_EFFORT.strip().lower()
CODEX_APP_SERVER_SERVICE_TIER = CODEX_APP_SERVER_SERVICE_TIER.strip().lower()
CODEX_APP_SERVER_PROVIDER_BASE_URL = read_catalog_environment(_ENV, computed_defaults={"CODEX_APP_SERVER_PROVIDER_BASE_URL": _CODEX_PROVIDER_BASE_DEFAULT})["CODEX_APP_SERVER_PROVIDER_BASE_URL"].strip()
CODEX_APP_SERVER_PROVIDER_API_KEY_ENV = _str(
    "CODEX_APP_SERVER_PROVIDER_API_KEY_ENV",
    _CODEX_API_KEY_ENV_DEFAULT,
).strip()
# Persist only the non-secret provider definition into the Codex user profile
# so Desktop can resume Amadeus-created threads. Authentication remains backed
# by Amadeus's .env through Codex's command auth contract.
CODEX_APP_SERVER_SYNC_DESKTOP_PROVIDER = _bool(
    "CODEX_APP_SERVER_SYNC_DESKTOP_PROVIDER",
    True,
)
CODEX_APP_SERVER_PROVIDER_AUTH_ENV_FILE = _str(
    "CODEX_APP_SERVER_PROVIDER_AUTH_ENV_FILE",
    "",
).strip() or str(_ROOT / ".env")
CODEX_APP_SERVER_APPROVAL_MODE = _str("CODEX_APP_SERVER_APPROVAL_MODE", "host")
CODEX_APP_SERVER_TURN_TIMEOUT_S = _int("CODEX_APP_SERVER_TURN_TIMEOUT_S", 7200)
CODEX_APP_SERVER_APPROVAL_TIMEOUT_S = _int("CODEX_APP_SERVER_APPROVAL_TIMEOUT_S", 900)
CODEX_APP_SERVER_CANCEL_CONFIRM_TIMEOUT_S = _int(
    "CODEX_APP_SERVER_CANCEL_CONFIRM_TIMEOUT_S",
    30,
)
DIRECT_CODEX_PROVIDER_ENABLED = _bool("DIRECT_CODEX_PROVIDER_ENABLED", False)

DIRECT_CODEX_CLI_PREFIX_ARGS = _str("DIRECT_CODEX_CLI_PREFIX_ARGS", "")
DIRECT_CODEX_IGNORE_USER_CONFIG = _bool("DIRECT_CODEX_IGNORE_USER_CONFIG", False)
DIRECT_CODEX_PREFLIGHT_TIMEOUT_S = _int("DIRECT_CODEX_PREFLIGHT_TIMEOUT_S", 8)
DIRECT_CODEX_TIMEOUT_S = _int("DIRECT_CODEX_TIMEOUT_S", 7200)
DIRECT_CODEX_EVENT_SILENCE_WARN_S = _int("DIRECT_CODEX_EVENT_SILENCE_WARN_S", 60)
DIRECT_CODEX_STDERR_CAP_BYTES = _int("DIRECT_CODEX_STDERR_CAP_BYTES", 12000)
# Optional pinned Pi CLI; RPC controls execution while the Host owns Work.




PI_MODEL = read_catalog_environment(_ENV, computed_defaults={"PI_MODEL": DEEPSEEK_MODEL_NAME})["PI_MODEL"]
PI_EXTENSIONS_JSON = _str("PI_EXTENSIONS_JSON", "[]")
PI_TIMEOUT_S = _int("PI_TIMEOUT_S", 1800)
PROVIDER_RUN_EVENT_CAP = _int("PROVIDER_RUN_EVENT_CAP", 500)
PROVIDER_WORK_HEARTBEAT_S = _int("PROVIDER_WORK_HEARTBEAT_S", 45)
PROVIDER_WORK_QUIET_NOTICE_S = _int("PROVIDER_WORK_QUIET_NOTICE_S", 90)
PROVIDER_WORK_QUIET_REPEAT_S = _int("PROVIDER_WORK_QUIET_REPEAT_S", 300)
# Retired route selector, read only during migration. It cannot select a runtime
# or grant/deny Work. Cooperative is the sole runtime with both routing strategies.
COOPERATIVE_CHAT_ENABLED = _bool("COOPERATIVE_CHAT_ENABLED", True)
_RETIRED_SETTINGS = (
    ({
        "key": "COOPERATIVE_CHAT_ENABLED",
        "value": COOPERATIVE_CHAT_ENABLED,
        "source": _ENV.source("COOPERATIVE_CHAT_ENABLED"),
        "effective_behavior": "cooperative_only",
    },)
    if _ENV.configured("COOPERATIVE_CHAT_ENABLED") else ()
)
if _RETIRED_SETTINGS and not COOPERATIVE_CHAT_ENABLED:
    warnings.warn(
        "COOPERATIVE_CHAT_ENABLED=false is retired and ignored: Cooperative is "
        "the sole Chat runtime. The old Off value selected the original runtime; "
        "it never prohibited Work execution. Existing Work permissions still apply.",
        RuntimeWarning,
        stacklevel=2,
    )


def retired_settings() -> list[dict[str, object]]:
    """Known non-sensitive startup facts; no settings or source files are changed."""
    return [dict(row) for row in _RETIRED_SETTINGS]


def _retired_value(key: str, value: object, default: object, behavior: str) -> None:
    """Keep explicit obsolete choices observable without exporting active knobs."""
    global _RETIRED_SETTINGS
    if not _ENV.configured(key) or value == default:
        return
    _RETIRED_SETTINGS += ({"key": key, "value": value, "source": _ENV.source(key),
        "effective_behavior": behavior},)
    warnings.warn(f"{key} is retired and ignored: {behavior}.", RuntimeWarning, stacklevel=2)


def _retired_boolean(key: str, default: bool, behavior: str) -> None:
    _retired_value(key, _bool(key, default), default, behavior)


def _retired_choice(key: str, default: str, choices: frozenset[str], behavior: str) -> None:
    value = _str(key, default).strip().lower()
    # The retired-key projection only includes known non-sensitive choices.
    _retired_value(key, value if value in choices else None, default, behavior)


# Professional routing is the default. False selects basic cooperative routing.
# A failed professional decision never falls back to a different route.
COOPERATIVE_WORK_PLANNER_ENABLED = _bool("COOPERATIVE_WORK_PLANNER_ENABLED", True)
# Optional model on the existing LLM backend; empty inherits the role model.
COOPERATIVE_WORK_PLANNER_MODEL = COOPERATIVE_WORK_PLANNER_MODEL.strip()
COOPERATIVE_CHAT_PROVIDER = WORK_EXECUTION_PROVIDER
COOPERATIVE_CHAT_REQUIREMENTS_JSON = _str(
    "COOPERATIVE_CHAT_REQUIREMENTS_JSON",
    "{}",
)
COOPERATIVE_CHAT_ADDITIONAL_REQUIREMENTS_JSON = _str(
    "COOPERATIVE_CHAT_ADDITIONAL_REQUIREMENTS_JSON", "{}",
)
COOPERATIVE_CHAT_QUERY_TIMEOUT_S = _float("COOPERATIVE_CHAT_QUERY_TIMEOUT_S", 45.0)
COOPERATIVE_CHAT_QUERY_MAX_TOKENS = _int("COOPERATIVE_CHAT_QUERY_MAX_TOKENS", 900)
_chat_temperature_field = configuration_field("COOPERATIVE_CHAT_TEMPERATURE")
if not _chat_temperature_field["min"] <= COOPERATIVE_CHAT_TEMPERATURE <= _chat_temperature_field["max"]:
    raise ValueError("COOPERATIVE_CHAT_TEMPERATURE must be a finite number between "
        f"{_chat_temperature_field["min"]} and {_chat_temperature_field["max"]}")
COOPERATIVE_CHAT_PERMISSION_POLICY = _str(
    "COOPERATIVE_CHAT_PERMISSION_POLICY", "ask",
).strip().lower()
if COOPERATIVE_CHAT_PERMISSION_POLICY not in {"deny", "ask"}:
    raise ValueError("COOPERATIVE_CHAT_PERMISSION_POLICY supports deny or ask")
# Host-owned Project trust roots. Project/Scratch/focus routing and Host diff
# inspection read only this setting; retired Provider settings cannot widen it.
WORK_PROJECT_ALLOWLIST = _str("WORK_PROJECT_ALLOWLIST", "")
WORK_AUTO_ACCEPT_APPROVED_EXPORTS = _bool("WORK_AUTO_ACCEPT_APPROVED_EXPORTS", True)
# The roster's candidate list lets the model name which existing task it means
# (workspace_ref) instead of leaving the host to infer it. Default **off**,
# measured 2026-07-31: across A5 (one task, anaphoric follow-up) and B1 (two
# concurrent tasks, pronoun reference) the model named a candidate 0 out of 18
# times, and turning the list off changed nothing — 8/8 vs 8/8 tag emission on
# A5, step-for-step identical scoring on B1. Every binding was made by the
# host-side deterministic resolver, which is fail-closed and therefore the more
# trustworthy of the two paths anyway. The list costs ~380 characters of every
# turn once Provider work exists, in the same prompt budget as the character.
#
# Kept rather than deleted because the capability it represents — the model
# stating its choice so the binding is checkable instead of inferred — is the
# model-side half of "propose, then verify". It is worth revisiting if the
# delegate ever becomes a native tool call, where workspace_ref would be an
# enum the schema enforces rather than a request made in prose; or if the
# host resolver starts failing on references it cannot ground (titles without
# filenames, three or more plausible targets).
WORK_ROSTER_CANDIDATES = _bool("WORK_ROSTER_CANDIDATES", False)
# Require every delegate to declare what the user asked for: execute the work,
# or report on work already done. The read-only invariant — a status question
# must never create work — was stated as prose telling the model to refrain,
# and refraining kept losing (2026-07-31: violated in 20% of tag-path runs and
# 58% of tool-path runs). Filling a required slot is a classification rather
# than an inhibition, and once declared the host can enforce the invariant
# instead of hoping.
#
# Default **on**, measured 2026-07-31 on B1: the step that says "just report
# its status" went from 4/5 clean to 8/8, hard failures 1 -> 0, with the model
# declaring report-only 6 times and the host refusing each. No cost on the
# actionable path (A5 10/10, B1 16/16). An undeclared delegate still runs, so a
# model that ignores the attribute degrades to the previous behaviour rather
# than having its work silently dropped.
DELEGATE_INTENT_ATTRIBUTE = _bool("DELEGATE_INTENT_ATTRIBUTE", True)
# A third intent value, for taking work back. The prompt had no verb for
# withdrawal at all, so the model reached for the only structured action it had
# and delegated "stop the running task" as work to execute: measured 2026-07-31
# on B1, "stop that one" created a third WorkItem in 3 of 5 runs. Even the
# benign variant had the character say it had stopped something that was never
# cancelled. Interruption is host-owned (ProviderRuntime.cancel and every
# adapter already implement it), so the model only has to name the intent.
#
# Default **on**: every path it opens is fail-closed — cancel exactly one
# unambiguous run, ask when several fit, say so honestly when none do — and it
# replaces a behaviour that starts unrequested work. Turning it off removes the
# verb from the prompt as well, restoring the previous contract exactly.
DELEGATE_RETRACT_INTENT = _bool("DELEGATE_RETRACT_INTENT", True)
# A fourth value, for changing work that already exists. Which task a follow-up
# extends is a question about what the user meant, and the model has the whole
# conversation while the host has one sentence; the host had been guessing from
# phrasing, with the gate backwards -- it grounded pronouns ("that file") and
# skipped the easier case where the filename is written out, so explicitly named
# follow-ups became new tasks 10 times out of 10 (2026-08-01, B3 and E1).
#
# Declaring it lets the host stop classifying and only resolve: one matching
# task binds, none means there is nothing to amend so it is new, several is the
# one case worth a question. Default **on** — every outcome is deterministic,
# and an undeclared delegate keeps the previous behaviour rather than being
# dropped. Off also removes the verb from the prompt, restoring the old
# contract exactly.
DELEGATE_AMEND_INTENT = _bool("DELEGATE_AMEND_INTENT", True)
# A fifth value, for saying which project this conversation is working in.
# Work that names no project now goes to a fresh scratch workspace, which made
# naming one the only thing keeping an instruction inside a repository -- and
# measured 2026-08-03, the model names it 2-4 times in 12 with no wording
# moving it. The failures are all references whose target is not in the prompt
# ("this project", a bare filename), so it is missing information rather than
# poor judgement.
#
# Said once instead, it lands 6 times in 6, and a whole two-project session
# holds 47 of 48 -- including the switch taken with the history full of work in
# the first project. The working turns in between never repeat the project,
# which is why the host has to carry it. Default **on**: without it, project
# work keeps landing in an empty directory, and a conversation that never
# declares one behaves exactly as before.
DELEGATE_FOCUS_INTENT = _bool("DELEGATE_FOCUS_INTENT", True)
# Who gets to say how a task ended. The provider adapter maps a process exit
# code straight to "done", which is honest about the process and says nothing
# about the work: on 2026-07-31 a run whose every tool call was denied exited 0
# and was narrated as a finished chess game saved to the Desktop, while the
# ledger had already recorded attention=conflict from the tool evidence and an
# empty git delta. Two independent verdicts, and the louder one was wrong.
#
# With this on, WorkActivity keeps rendering the result canvas but defers the
# spoken terminal note to the ledger, which speaks only after assessing. Runs
# the ledger does not track are unaffected and keep their WorkActivity
# narration, which is also the fallback if no assessment arrives.
WORK_LEDGER_OWNS_TERMINAL_NARRATION = _bool(
    "WORK_LEDGER_OWNS_TERMINAL_NARRATION", True
)
# Old whole-turn choices have no execution or recovery authority. Read explicit
# non-default values during the migration period so ignored choices remain visible.
for _retired_key, _retired_default, _retired_behavior in (
    ("WORK_DELEGATE_REPAIR", False, "work_requires_an_original_proposal"),
    ("DELEGATE_RESEND_ON_OMISSION", False, "no_omission_resend"),
    ("LLM_DELEGATE_TOOL_CALLS", False, "native_delegate_transport_retired"),
    ("ACTION_EXISTENCE_CONTROL_ENVELOPE_ENABLED", False, "role_control_envelope_retired"),
    ("CONTROL_DECISION_SHADOW_ENABLED", True, "old_control_shadow_retired"),
    ("CONTROL_DECISION_AUTHORITY_ENABLED", True, "cooperative_owns_turn_authority"),
    ("COMPOUND_CONTROL_AUTHORITY_ENABLED", True, "planner_owns_compound_decisions"),
    ("COMPOUND_CONTROL_SHADOW_ENABLED", False, "old_compound_shadow_retired"),
):
    _retired_boolean(_retired_key, _retired_default, _retired_behavior)
_retired_choice("ACTION_EXISTENCE_COMMITMENT_RECOVERY_MODE", "candidate",
    frozenset({"off", "shadow", "candidate"}), "no_commitment_recovery")
_retired_value("CONTROL_DECISION_AUTHORITY_TIMEOUT_S",
    _float("CONTROL_DECISION_AUTHORITY_TIMEOUT_S", 30.0), 30.0,
    "planner_uses_control_decision_timeout")
# These budgets remain consumed by the professional Work Planner.
CONTROL_DECISION_PROJECT_LIMIT = _int("CONTROL_DECISION_PROJECT_LIMIT", 200)
CONTROL_DECISION_WORK_ITEM_LIMIT = _int("CONTROL_DECISION_WORK_ITEM_LIMIT", 200)
CONTROL_DECISION_EXHAUSTIVE_CANDIDATE_LIMIT = _int(
    "CONTROL_DECISION_EXHAUSTIVE_CANDIDATE_LIMIT", 64
)
CONTROL_DECISION_MAX_TOKENS = _int("CONTROL_DECISION_MAX_TOKENS", 900)
CONTROL_DECISION_TIMEOUT_S = _int("CONTROL_DECISION_TIMEOUT_S", 45)

# Observe how the existing Work/AUIP/Browser witnesses converge for one origin
# turn.  This adds no planner call and owns no dispatch: it records immutable
# provenance plus a read-only ShadowTurnDecision so cardinality and cross-axis
# relations can be replayed before any production authority migration.
TURN_DECISION_SHADOW_ENABLED = _bool("TURN_DECISION_SHADOW_ENABLED", True)

# AUIP action existence has a source-local decision axis because an AppSession
# is neither Provider Work nor a Project/WorkItem.  When enabled, the role
# prompt no longer carries a duplicate AUIP tag contract: the role speaks
# naturally while this bounded pass selects the requested transition in
# parallel.  The role-routing matrix and assembled visible-runtime journey
# proved the no-Work launch, real AppSession attach, mode change, and leave
# boundaries without delaying first speech.  It is therefore the default
# authority; setting the flag false restores the legacy inline-role proposal
# for bounded rollback.
AUIP_CONTROL_DECISION_ENABLED = _bool("AUIP_CONTROL_DECISION_ENABLED", True)

# Generation preference; never restyles existing artifacts or overrides user design.

# Resolve the entity of an already-proposed Project focus against complete
# host catalogs.  Genuine ambiguity becomes a one-shot Slice selection before
# any destination mutation or Provider start; it does not make the experimental
# ControlDecision shadow authoritative.
REFERENCE_CLARIFICATION_ENABLED = _bool("REFERENCE_CLARIFICATION_ENABLED", True)
# Task lookup: retrieval replaces injection as the way the main chat knows
# about past work (task_lookup_work_order.md). The host resolves which task
# the user means BEFORE the model speaks -- an exact-filename index first, a
# literal-overlap prefilter plus one side-channel pick only when that misses
# -- because asking the model to notice a task is absent from its list fails
# 3 times in 9 by confidently answering about the wrong task. Also gives
# intent="report" the answering half it never had: facts from the ledger,
# spoken through a second pass on the base prompt. One switch by design
# (rule R7).
#
# On by default since 2026-08-02, when every acceptance item in the work
# order's section 7 passed, including on a real machine: four status questions
# resolved to the task actually asked about and were answered from the ledger
# rather than the provider's self-report, and an amendment bound back to its
# task through the index. In the shipping configuration an ordinary turn pays
# nothing for this -- the pre-turn pass has no consumer while roster candidate
# rows are off, so it does not run -- and the index is only queried when a tag
# carrying a filename arrives. The switch itself retires once the [TASK-LOOKUP]
# counters have enough real usage to say whether the second rung earns its
# second, which is the one thing no test could produce.
TASK_LOOKUP_ENABLED = _bool("TASK_LOOKUP_ENABLED", True)
# P1 worktree isolation: when enabled, the Host allocates an isolated Git
# worktree for every new Project write WorkItem. Providers only consume the
# resulting cwd and never own the workspace identity.
WORK_WORKTREE_ISOLATION = _bool("WORK_WORKTREE_ISOLATION", False)
_LOCAL_APP_STATE = Path(os.getenv("LOCALAPPDATA") or (Path.home() / ".amadeus"))
_DEFAULT_WORKTREE_ROOT = (
    _LOCAL_APP_STATE / "Amadeus" / "worktrees"
    if os.getenv("LOCALAPPDATA")
    else _LOCAL_APP_STATE / "worktrees"
)
WORK_WORKTREE_ROOT = (
    _str("WORK_WORKTREE_ROOT", str(_DEFAULT_WORKTREE_ROOT)).strip()
    or str(_DEFAULT_WORKTREE_ROOT)
)
WORK_WORKTREE_ENSURE_TIMEOUT_S = _float("WORK_WORKTREE_ENSURE_TIMEOUT_S", 30.0)
# Where work that belongs to no known project goes. Every such task gets its own
# git repository under this root, so one-off creation never writes into a real
# project. See docs/work_destination_work_order.md.
WORK_SCRATCH_ROOT = _str("WORK_SCRATCH_ROOT", str(_ROOT / "runtime" / "scratch"))
WORK_NARRATION_MIN_INTERVAL_S = _float("WORK_NARRATION_MIN_INTERVAL_S", 20.0)
WORK_NARRATION_DIAGNOSTIC_FIRST_N = _int("WORK_NARRATION_DIAGNOSTIC_FIRST_N", 5)
WORK_NARRATION_DIAGNOSTIC_EVERY_N = _int("WORK_NARRATION_DIAGNOSTIC_EVERY_N", 25)
AUIP_NARRATION_ENABLED = _bool("AUIP_NARRATION_ENABLED", True)
AUIP_NARRATION_NORMAL_BEAT_STRIDE = _int("AUIP_NARRATION_NORMAL_BEAT_STRIDE", 3)
# ``structured`` keeps Host admission/cadence but combines semantic selection
# and role rendering into one fact-id-bound presentation call. ``split`` is the
# reversible Observer -> Narrator baseline.
AUIP_PRESENTATION_MODE = _str("AUIP_PRESENTATION_MODE", "structured").strip().lower()
# AppSession-local dialogue mode. ``b2`` is the promoted Alpha default and
# enables the candidate-locked, receipt-before-delivery foreground action
# handoff. ``off`` preserves the legacy split path and ``a1`` changes memory
# placement only; both remain explicit rollback modes.
AUIP_APPSESSION_ROLE_BRANCH_MODE = _str(
    "AUIP_APPSESSION_ROLE_BRANCH_MODE", "b2"
).strip().lower()
if AUIP_APPSESSION_ROLE_BRANCH_MODE not in {"off", "a1", "b2"}:
    raise ValueError("AUIP_APPSESSION_ROLE_BRANCH_MODE must be off, a1, or b2")
# Reversible extension for action families whose payload cannot be enumerated
# into B2 candidates. ``candidate`` keeps the same receipt-held role owner but
# lets that one call fill only a manifest-declared open action schema. Reactor
# and reactive-defense attached Journeys passed the Alpha promotion gate; off
# remains the rollback to the former split Participant path.
AUIP_B2_OPEN_PAYLOAD_MODE = _str(
    "AUIP_B2_OPEN_PAYLOAD_MODE", "candidate"
).strip().lower()
if AUIP_B2_OPEN_PAYLOAD_MODE not in {"off", "candidate"}:
    raise ValueError("AUIP_B2_OPEN_PAYLOAD_MODE must be off or candidate")




AUIP_NARRATION_TIMEOUT_S = _float("AUIP_NARRATION_TIMEOUT_S", 12.0)
# Participant proposal and silent main-role authorization are decision-quality
# lanes, not narration. They reuse the typed tool transport but may select a
# stronger model profile without making routine commentary equally expensive.



AUIP_ACTION_SERVICE_TIER = AUIP_ACTION_SERVICE_TIER.strip().lower()
if AUIP_ACTION_SERVICE_TIER not in option_values(configuration_field("AUIP_ACTION_SERVICE_TIER")):
    raise ValueError(
        "AUIP_ACTION_SERVICE_TIER must be auto, default, fast, or priority"
    )
AUIP_ACTION_TIMEOUT_S = _float("AUIP_ACTION_TIMEOUT_S", 8.0)
# Material Provider events may arrive in bursts.  The live event channel still
# carries every event; this only coalesces the much heavier Work projection.
WORK_PROVIDER_SNAPSHOT_MIN_INTERVAL_S = _float(
    "WORK_PROVIDER_SNAPSHOT_MIN_INTERVAL_S", 1.0
)
# A stuck chat/TTS busy flag must not erase a business-terminal report.  The
# Observer waits this long for the shared voice lane, then publishes the same
# truthful report as text and leaves the voice channel alone.
WORK_TERMINAL_NARRATION_MAX_WAIT_S = _float(
    "WORK_TERMINAL_NARRATION_MAX_WAIT_S", 20.0
)

# Wake word settings. SenseVoice is intended to be the lightweight always-on
# recognizer; Qwen-ASR remains the lazy-loaded full recognizer.


WAKE_MATCH_THRESHOLD = _float("WAKE_MATCH_THRESHOLD", 0.10)
WAKE_AUTO_START_WITH_WALLPAPER = _bool("WAKE_AUTO_START_WITH_WALLPAPER", True)

WAKE_AWAKE_SECONDS = _float("WAKE_AWAKE_SECONDS", 60.0)
WAKE_BRIDGE_MAX_SECONDS = _float("WAKE_BRIDGE_MAX_SECONDS", 45.0)
WAKE_BRIDGE_AUTO_SEND = _bool("WAKE_BRIDGE_AUTO_SEND", False)
WAKE_VAD_THRESHOLD = _float("WAKE_VAD_THRESHOLD", 0.45)
WAKE_MIN_SEGMENT_RMS = _float("WAKE_MIN_SEGMENT_RMS", 0.003)


WAKE_TEMPLATE_CACHE_ENABLED = _bool("WAKE_TEMPLATE_CACHE_ENABLED", True)
WAKE_TEMPLATE_CACHE_DIR = _str("WAKE_TEMPLATE_CACHE_DIR", str(_ROOT / "runtime" / "wake_templates"))
WAKE_TEMPLATE_CACHE_THRESHOLD = _float("WAKE_TEMPLATE_CACHE_THRESHOLD", 0.68)
WAKE_TEMPLATE_CACHE_LEARN_THRESHOLD = _float("WAKE_TEMPLATE_CACHE_LEARN_THRESHOLD", 0.80)
WAKE_TEMPLATE_CACHE_MAX_PER_DEVICE = _int("WAKE_TEMPLATE_CACHE_MAX_PER_DEVICE", 8)
WAKE_TEMPLATE_CACHE_MIN_MS = _float("WAKE_TEMPLATE_CACHE_MIN_MS", 500.0)
WAKE_TEMPLATE_CACHE_MAX_MS = _float("WAKE_TEMPLATE_CACHE_MAX_MS", 2600.0)
WAKE_ENERGY_FALLBACK = _bool("WAKE_ENERGY_FALLBACK", False)
WAKE_ENERGY_START_RMS = _float("WAKE_ENERGY_START_RMS", 0.020)
WAKE_ENERGY_END_RMS = _float("WAKE_ENERGY_END_RMS", 0.010)
WAKE_DEBUG_AUDIO = _bool("WAKE_DEBUG_AUDIO", False)

# ===========================================================================
# Realtime acoustic echo cancellation
# ===========================================================================


# 初始猜测值，后续按真机实测调整；显式 AEC_REALTIME_DELAY_MS 会覆盖这些分类默认值。
AEC_DELAY_MS_BLUETOOTH = _float("AEC_DELAY_MS_BLUETOOTH", 220.0)
AEC_DELAY_MS_INTERNAL = _float("AEC_DELAY_MS_INTERNAL", 80.0)
AEC_DELAY_MS_USB = _float("AEC_DELAY_MS_USB", 120.0)
AEC_REALTIME_ENABLE_NS = _bool("AEC_REALTIME_ENABLE_NS", False)
AEC_REALTIME_ENABLE_AGC = _bool("AEC_REALTIME_ENABLE_AGC", False)

AEC_REALTIME_DEBUG = _bool("AEC_REALTIME_DEBUG", False)
ASR_ECHO_GUARD_ENABLED = _bool("ASR_ECHO_GUARD_ENABLED", True)
ASR_ECHO_GUARD_CORR_THRESHOLD = _float("ASR_ECHO_GUARD_CORR_THRESHOLD", 0.74)
ASR_ECHO_GUARD_RESIDUAL_CORR_THRESHOLD = _float("ASR_ECHO_GUARD_RESIDUAL_CORR_THRESHOLD", 0.58)
ASR_ECHO_GUARD_RESIDUAL_RATIO_THRESHOLD = _float("ASR_ECHO_GUARD_RESIDUAL_RATIO_THRESHOLD", 0.80)
ASR_ECHO_GUARD_MIN_REF_RMS = _float("ASR_ECHO_GUARD_MIN_REF_RMS", 0.004)
ASR_ECHO_GUARD_REFERENCE_PAD_MS = _float("ASR_ECHO_GUARD_REFERENCE_PAD_MS", 900.0)
ASR_ECHO_GUARD_BARGE_IN_RAW_CORR_THRESHOLD = _float("ASR_ECHO_GUARD_BARGE_IN_RAW_CORR_THRESHOLD", 0.82)
ASR_ECHO_GUARD_BARGE_IN_RESIDUAL_CORR_THRESHOLD = _float("ASR_ECHO_GUARD_BARGE_IN_RESIDUAL_CORR_THRESHOLD", 0.50)
ASR_ECHO_GUARD_BARGE_IN_RATIO_THRESHOLD = _float("ASR_ECHO_GUARD_BARGE_IN_RATIO_THRESHOLD", 0.90)
ASR_ECHO_GUARD_BARGE_IN_STRONG_RAW_CORR_THRESHOLD = _float("ASR_ECHO_GUARD_BARGE_IN_STRONG_RAW_CORR_THRESHOLD", 0.92)
BARGE_IN_VAD_THRESHOLD = _float("BARGE_IN_VAD_THRESHOLD", 0.55)
BARGE_IN_MIN_RMS = _float("BARGE_IN_MIN_RMS", 0.012)
BARGE_IN_START_DELAY_MS = _float("BARGE_IN_START_DELAY_MS", 350.0)
BARGE_IN_ECHO_CONFIRM_MS = _float("BARGE_IN_ECHO_CONFIRM_MS", 96.0)

# ===========================================================================
# 麦克风选择
# ===========================================================================
# 优先匹配的设备名称关键词（部分匹配，不区分大小写），留空则纯靠 RMS 竞争

MICROPHONE_FALLBACK_DEVICE_INDEX = _int("MICROPHONE_FALLBACK_DEVICE_INDEX", -1)
MICROPHONE_FALLBACK_NAME = _str("MICROPHONE_FALLBACK_NAME", "")
# 直接指定设备索引（-1 = 不强制，使用自动选择）

# ===========================================================================
# OpenClaw
# ===========================================================================

OPENCLAW_TOKEN       = OPENCLAW_GATEWAY_TOKEN
OPENCLAW_PROJECT_DIR = OPENCLAW_PROJECT_DIR   # Node.js 项目根目录（本机路径）
