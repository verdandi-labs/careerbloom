import asyncio

import pytest

from llm import fallback
from llm.security import LimitExceededError


class LimitReachedGroqClient:
    def __init__(self, model: str):
        self.model = model

    async def generate(self, prompt, user_id, db, bypass_limits=False):
        raise LimitExceededError("Daily request limit reached")

    async def stream(self, prompt, user_id, db, bypass_limits=False):
        raise LimitExceededError("Daily request limit reached")
        yield ""


def _unexpected_cloudflare_client(model: str):
    raise AssertionError("Cloudflare fallback must not run after a quota error")


def test_run_invoke_with_fallback_propagates_limit_exceeded(monkeypatch):
    monkeypatch.setattr(fallback, "GroqClient", LimitReachedGroqClient)
    monkeypatch.setattr(fallback, "CloudflareClient", _unexpected_cloudflare_client)

    with pytest.raises(LimitExceededError):
        asyncio.run(
            fallback.run_invoke_with_fallback(
                prompt=[],
                user_id="user-id",
                db=object(),
            )
        )


def test_run_with_fallback_propagates_limit_exceeded(monkeypatch):
    monkeypatch.setattr(fallback, "GroqClient", LimitReachedGroqClient)
    monkeypatch.setattr(fallback, "CloudflareClient", _unexpected_cloudflare_client)

    async def collect():
        return [
            update
            async for update in fallback.run_with_fallback(
                prompt=[],
                user_id="user-id",
                db=object(),
            )
        ]

    with pytest.raises(LimitExceededError):
        asyncio.run(collect())
