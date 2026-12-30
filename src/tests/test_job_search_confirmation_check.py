import asyncio
from types import SimpleNamespace
from uuid import uuid4

import pytest

from job_search import confirmation_check
from job_search.confirmation_check import (
    CONFIRMATION_CHECK_MAX_TOKENS,
    CONFIRMATION_CHECK_MODEL,
    CONFIRMATION_CHECK_TIMEOUT_SECONDS,
    ConfirmationCheckError,
    build_confirmation_check_prompt,
    check_job_search_confirmation,
    parse_confirmation_check_json,
)
from llm.security import LimitExceededError


def test_parse_confirmation_check_json_accepts_confirmed_payload():
    payload = parse_confirmation_check_json(
        '{"confirmed": true, "titles": ["Software Developer"], "places": ["Madrid"]}'
    )
    assert payload.confirmed is True
    assert payload.titles == ["Software Developer"]
    assert payload.places == ["Madrid"]


def test_parse_confirmation_check_json_accepts_unconfirmed_payload():
    payload = parse_confirmation_check_json(
        '{"confirmed": false, "titles": ["Developer"], "places": ["Madrid"]}'
    )
    assert payload.confirmed is False


@pytest.mark.parametrize(
    "text",
    [
        "",
        "not json",
        '```json\n{"confirmed": true, "titles": ["Developer"], "places": ["Madrid"]}\n```',
        'Here is the JSON: {"confirmed": true, "titles": ["Developer"], "places": ["Madrid"]}',
        '{"confirmed": true, "titles": ["Developer"], "places": ["Madrid"]} extra',
        '{"confirmed": "true", "titles": ["Developer"], "places": ["Madrid"]}',
        '{"confirmed": 1, "titles": ["Developer"], "places": ["Madrid"]}',
        '{"confirmed": true, "titles": ["Developer"]}',
        '{"confirmed": true, "places": ["Madrid"]}',
        '{"confirmed": true, "titles": "Developer", "places": ["Madrid"]}',
        '{"confirmed": true, "titles": ["Developer"], "places": ["Madrid"], "url": "https://example.com"}',
        '{"confirmed": false, "titles": ["One", "Two", "Three", "Four"], "places": ["Madrid"]}',
        '{"confirmed": false, "titles": ["Developer"], "places": ["One", "Two", "Three"]}',
    ],
)
def test_parse_confirmation_check_json_rejects_invalid_output(text):
    with pytest.raises(ConfirmationCheckError):
        parse_confirmation_check_json(text)


def test_build_confirmation_check_prompt_uses_only_last_messages():
    prompt = build_confirmation_check_prompt(
        "Search for these?\nSoftware Developer Madrid",
        "yes",
    )
    assert len(prompt) == 2
    assert "Search for these?" in prompt[1].content
    assert "Software Developer Madrid" in prompt[1].content
    assert "yes" in prompt[1].content
    assert "confirmed" in prompt[0].content


def test_build_client_uses_cheapest_json_model_config(monkeypatch):
    captured = {}

    class FakeChatOpenAI:
        def __init__(self, **kwargs):
            captured.update(kwargs)

    monkeypatch.setattr(confirmation_check, "ChatOpenAI", FakeChatOpenAI)
    monkeypatch.setattr(
        confirmation_check,
        "get_settings",
        lambda: SimpleNamespace(
            GROQ_API_KEY="test-key",
            GROQ_BASE_URL="https://example.invalid/openai",
        ),
    )

    confirmation_check._build_client()

    assert captured["model"] == CONFIRMATION_CHECK_MODEL
    assert captured["max_tokens"] == CONFIRMATION_CHECK_MAX_TOKENS
    assert captured["reasoning_effort"] == "low"
    assert captured["timeout"] == CONFIRMATION_CHECK_TIMEOUT_SECONDS
    assert captured["max_retries"] == 0
    assert captured["model_kwargs"] == {"response_format": {"type": "json_object"}}


def test_check_job_search_confirmation_registers_usage(monkeypatch):
    calls = []
    response_payload = (
        '{"confirmed": true, "titles": ["Software Developer"], "places": ["Madrid"]}'
    )

    class FakeClient:
        async def ainvoke(self, prompt):
            calls.append(("invoke", prompt))
            return SimpleNamespace(
                content=response_payload,
                usage_metadata={"total_tokens": 42},
            )

    async def fake_check_daily_limits(user_id, db):
        calls.append(("check", user_id))

    async def fake_register_request(user_id, tokens, db):
        calls.append(("register", user_id, tokens))

    monkeypatch.setattr(
        confirmation_check, "check_daily_limits", fake_check_daily_limits
    )
    monkeypatch.setattr(confirmation_check, "register_request", fake_register_request)
    monkeypatch.setattr(confirmation_check, "_build_client", FakeClient)

    user_id = uuid4()
    payload = asyncio.run(
        check_job_search_confirmation(
            user_id,
            "Search for these?\nSoftware Developer Madrid",
            "yes",
            object(),
        )
    )

    assert payload.confirmed is True
    assert ("check", str(user_id)) in calls
    assert ("register", str(user_id), 42) in calls
    assert calls[0] == ("check", str(user_id))


def test_check_job_search_confirmation_registers_invalid_output(monkeypatch):
    registered = []

    class FakeClient:
        async def ainvoke(self, prompt):
            return SimpleNamespace(
                content="not json",
                usage_metadata={"total_tokens": 17},
            )

    async def fake_check_daily_limits(user_id, db):
        return None

    async def fake_register_request(user_id, tokens, db):
        registered.append((user_id, tokens))

    monkeypatch.setattr(
        confirmation_check, "check_daily_limits", fake_check_daily_limits
    )
    monkeypatch.setattr(confirmation_check, "register_request", fake_register_request)
    monkeypatch.setattr(confirmation_check, "_build_client", FakeClient)

    user_id = uuid4()
    with pytest.raises(ConfirmationCheckError):
        asyncio.run(
            check_job_search_confirmation(
                user_id,
                "Search for these?\nSoftware Developer Madrid",
                "yes",
                object(),
            )
        )

    assert registered == [(str(user_id), 17)]


def test_check_job_search_confirmation_propagates_quota_error(monkeypatch):
    invoked = False

    class FakeClient:
        async def ainvoke(self, prompt):
            nonlocal invoked
            invoked = True

    async def fake_check_daily_limits(user_id, db):
        raise LimitExceededError("Daily request limit reached")

    monkeypatch.setattr(
        confirmation_check, "check_daily_limits", fake_check_daily_limits
    )
    monkeypatch.setattr(confirmation_check, "_build_client", FakeClient)

    with pytest.raises(LimitExceededError):
        asyncio.run(
            check_job_search_confirmation(
                uuid4(),
                "Search for these?\nSoftware Developer Madrid",
                "yes",
                object(),
            )
        )

    assert invoked is False
