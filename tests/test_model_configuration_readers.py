"""Model configuration remains authoritative for every lifecycle/status reader."""

import pytest

from config import settings
from llm import client
from llm.local_backends import should_manage_local_server
from server import auip_narration_llm, work_observer_llm


@pytest.fixture(autouse=True)
def restore_configuration(monkeypatch):
    for module in (settings, client):
        for name in ("LLM_PROVIDER", "LOCAL_LLM_TYPE"):
            monkeypatch.setattr(module, name, getattr(module, name))
    monkeypatch.setattr(client, "llm_client", None)
    for name, value in {
        "LOCAL_LLM_LAUNCH_MODE": "managed", "WORK_OBSERVER_PROVIDER": "",
        "AUIP_NARRATION_PROVIDER": "", "DEEPSEEK_API_KEY": "", "OPENAI_API_KEY": "test",
    }.items():
        monkeypatch.setattr(settings, name, value)


def test_configuration_reaches_lifecycle_and_auxiliary_model_readers(monkeypatch):
    client.configure(llm_provider="local", local_llm_type="llama_server")
    assert should_manage_local_server(settings)
    assert client.LLM_PROVIDER == work_observer_llm._provider() == auip_narration_llm._provider() == "local"
    assert settings.LLM_PROVIDER == "local" and settings.LOCAL_LLM_TYPE == "llama_server"
    client.configure(llm_provider="openai", local_llm_type="lmstudio")
    assert not should_manage_local_server(settings)
    assert client.LLM_PROVIDER == work_observer_llm._provider() == auip_narration_llm._provider() == "openai"
    assert settings.LLM_PROVIDER == "openai" and settings.LOCAL_LLM_TYPE == "lmstudio"
    monkeypatch.setattr(settings, "WORK_OBSERVER_PROVIDER", "deepseek")
    monkeypatch.setattr(settings, "AUIP_NARRATION_PROVIDER", "bedrock")
    assert work_observer_llm._provider() == "deepseek"
    assert auip_narration_llm._provider() == "bedrock"


def test_invalid_local_type_cannot_partially_change_provider():
    before = (client.LLM_PROVIDER, settings.LLM_PROVIDER, client.LOCAL_LLM_TYPE)
    with pytest.raises(ValueError, match="unsupported local LLM type"):
        client.configure(llm_provider="local", local_llm_type="invalid")
    assert (client.LLM_PROVIDER, settings.LLM_PROVIDER, client.LOCAL_LLM_TYPE) == before


def test_anthropic_selection_reaches_readers_and_leaves_openai_family_clients(monkeypatch):
    stale = object()
    monkeypatch.setattr(client, "llm_client", stale)
    monkeypatch.setattr(client, "anthropic_client", None)
    client.configure(llm_provider="deepseek")
    client.configure(llm_provider="anthropic")
    assert client.LLM_PROVIDER == settings.LLM_PROVIDER == work_observer_llm._provider() == "anthropic"
    # Anthropic owns its own SDK client; the previous service's client is dropped.
    assert client.llm_client is None and client.anthropic_client is None


def test_anthropic_main_chat_leaves_auxiliary_roles_on_their_own_providers(monkeypatch):
    from server.auip_b2_role_llm import has_b2_role_model_config
    from server.auip_participant_llm import has_auip_participant_llm_config
    from server.auip_role_authorizer_llm import has_auip_role_authorizer_config

    def auip_gates():
        return (
            auip_narration_llm.has_auip_narration_llm_config(),
            has_b2_role_model_config(),
            has_auip_participant_llm_config(),
            has_auip_role_authorizer_config(),
        )

    monkeypatch.setattr(settings, "AUIP_ACTION_PROVIDER", "")
    client.configure(llm_provider="anthropic")
    # No override and no DeepSeek key: an OpenAI key alone is not used, the
    # Work observer has no model provider, and every AUIP model gate is off.
    assert work_observer_llm._provider() == "anthropic"
    assert auip_gates() == (False, False, False, False)

    # A DeepSeek key alone moves the Work observer to DeepSeek; AUIP stays off.
    monkeypatch.setattr(settings, "DEEPSEEK_API_KEY", "test")
    assert work_observer_llm._provider() == "deepseek"
    assert auip_gates() == (False, False, False, False)

    # The documented fix: a DeepSeek override turns the AUIP lanes back on.
    monkeypatch.setattr(settings, "AUIP_NARRATION_PROVIDER", "deepseek")
    monkeypatch.setattr(settings, "AUIP_ACTION_PROVIDER", "deepseek")
    assert auip_gates() == (True, True, True, True)
