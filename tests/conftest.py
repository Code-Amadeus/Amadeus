"""Explicit opt-ins for integration tests that exercise optional features."""

import pytest


@pytest.fixture
def auip_enabled(monkeypatch):
    """Model a user who enabled application interaction before the turn."""
    monkeypatch.setattr("config.settings.AUIP_INTERACTION_ENABLED", True)
