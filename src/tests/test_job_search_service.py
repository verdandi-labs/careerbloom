import asyncio
from types import SimpleNamespace
from uuid import uuid4

from langchain_core.messages import HumanMessage, SystemMessage

from job_search.confirmation_check import (
    ConfirmationCheckError,
    ConfirmationCheckPayload,
)
from job_search.urls import build_search_url
from llm.security import LimitExceededError
from prompts.job_search import RESTATE_INSTRUCTION
from services import job_search as job_search_service


class FakeChatRepository:
    def __init__(self, messages=None):
        self.conversation = SimpleNamespace(id=uuid4())
        self.messages = list(messages or [])
        self.added = []

    async def get_or_create_conversation(self, user_id, feature, conversation_id=None):
        return self.conversation

    async def get_messages(self, user_id, conversation_id):
        return list(self.messages)

    async def add_message(
        self, user_id, conversation_id, role, content, suggestion=None
    ):
        message = SimpleNamespace(role=role, content=content, suggestion=suggestion)
        self.messages.append(message)
        self.added.append(message)
        return message


class FakeCvRepository:
    def __init__(self, headline="Software developer | Python"):
        self.headline = headline

    async def get_current_cv(self, user_id):
        return SimpleNamespace(headline=self.headline)


class FakeJobSearchRepository:
    def __init__(self):
        self.saved = []

    async def create_or_rotate(self, user_id, titles, places):
        self.saved.append((user_id, titles, places))
        return SimpleNamespace(job_search_id=uuid4())


class FakeGraph:
    def __init__(self, chunks=()):
        self.chunks = list(chunks)
        self.called = False
        self.states = []

    async def astream_events(self, state, config, version):
        self.called = True
        self.states.append(state)
        for chunk in self.chunks:
            yield {
                "event": "on_chat_model_stream",
                "data": {"chunk": SimpleNamespace(content=chunk)},
            }


async def _collect(generator):
    return [event async for event in generator]


def _run(stream):
    return asyncio.run(_collect(stream))


def _token_text(events):
    return "".join(event.text for event in events if event.kind == "token")


def _patch_service(monkeypatch, chat_repo, job_search_repo, graph):
    monkeypatch.setattr(job_search_service, "ChatRepository", lambda db: chat_repo)
    monkeypatch.setattr(
        job_search_service,
        "CvRepository",
        lambda db: FakeCvRepository(),
    )
    monkeypatch.setattr(
        job_search_service,
        "JobSearchRepository",
        lambda db: job_search_repo,
    )
    monkeypatch.setattr(job_search_service, "job_search_graph", graph)


def test_confirmed_yes_saves_searches_and_skips_stream(monkeypatch):
    assistant_message = SimpleNamespace(
        role="assistant",
        content="Search for these?\nSoftware Developer Madrid\n\nLast 24 hours",
    )
    chat_repo = FakeChatRepository([assistant_message])
    job_search_repo = FakeJobSearchRepository()
    graph = FakeGraph(["should not stream"])
    _patch_service(monkeypatch, chat_repo, job_search_repo, graph)

    check_calls = []

    async def fake_check(user_id, last_assistant_message, user_message, db):
        check_calls.append((user_id, last_assistant_message, user_message))
        return ConfirmationCheckPayload(
            confirmed=True,
            titles=["Software Developer"],
            places=["Madrid"],
        )

    monkeypatch.setattr(job_search_service, "check_job_search_confirmation", fake_check)
    user_id = uuid4()

    events = _run(
        job_search_service.stream_job_search(
            user_id,
            chat_repo.conversation.id,
            "yes",
            None,
            object(),
        )
    )

    assert events == [
        job_search_service.StreamEvent(
            kind="token", text=job_search_service.SUCCESS_MESSAGE
        )
    ]
    assert check_calls == [
        (user_id, assistant_message.content, "yes"),
    ]
    assert job_search_repo.saved == [
        (user_id, ["Software Developer"], ["Madrid"]),
    ]
    assert graph.called is False
    stored = chat_repo.added[-1]
    assert stored.role == "assistant"
    assert stored.content == job_search_service.SUCCESS_MESSAGE
    assert stored.suggestion["titles"] == ["Software Developer"]
    assert stored.suggestion["places"] == ["Madrid"]
    assert stored.suggestion["searches"] == [
        {
            "title": "Software Developer",
            "place": "Madrid",
            "url": build_search_url("Software Developer", "Madrid"),
        }
    ]


def test_yes_with_addition_does_not_save_and_streams(monkeypatch):
    chat_repo = FakeChatRepository(
        [
            SimpleNamespace(
                role="assistant",
                content="Search for these?\nSoftware Developer Madrid\n\nLast 24 hours",
            )
        ]
    )
    job_search_repo = FakeJobSearchRepository()
    graph = FakeGraph(["Which title", " should I add?"])
    _patch_service(monkeypatch, chat_repo, job_search_repo, graph)

    async def fake_check(user_id, last_assistant_message, user_message, db):
        return ConfirmationCheckPayload(
            confirmed=False,
            titles=["Software Developer"],
            places=["Madrid"],
        )

    monkeypatch.setattr(job_search_service, "check_job_search_confirmation", fake_check)

    events = _run(
        job_search_service.stream_job_search(
            uuid4(),
            chat_repo.conversation.id,
            "yes, also add Designer",
            None,
            object(),
        )
    )

    assert job_search_repo.saved == []
    assert graph.called is True
    assert _token_text(events) == "Which title should I add?"
    assert chat_repo.added[-1].content == "Which title should I add?"
    history = graph.states[0]["message_history"]
    assert not any(isinstance(item, SystemMessage) for item in history)


def test_invalid_check_json_saves_nothing_and_asks_restate(monkeypatch):
    chat_repo = FakeChatRepository(
        [
            SimpleNamespace(
                role="assistant",
                content="Search for these?\nSoftware Developer Madrid",
            )
        ]
    )
    job_search_repo = FakeJobSearchRepository()
    graph = FakeGraph(["Please restate the titles and the city or Europe"])
    _patch_service(monkeypatch, chat_repo, job_search_repo, graph)

    async def fake_check(user_id, last_assistant_message, user_message, db):
        raise ConfirmationCheckError("Output is not valid JSON")

    monkeypatch.setattr(job_search_service, "check_job_search_confirmation", fake_check)

    events = _run(
        job_search_service.stream_job_search(
            uuid4(),
            chat_repo.conversation.id,
            "yes",
            None,
            object(),
        )
    )

    assert job_search_repo.saved == []
    assert graph.called is True
    assert _token_text(events) == "Please restate the titles and the city or Europe"
    history = graph.states[0]["message_history"]
    assert isinstance(history[-2], SystemMessage)
    assert history[-2].content == RESTATE_INSTRUCTION
    assert isinstance(history[-1], HumanMessage)
    assert history[-1].content == "yes"
    assert chat_repo.added[-1].role == "assistant"


def test_invalid_confirmed_titles_saves_nothing_and_asks_restate(monkeypatch):
    chat_repo = FakeChatRepository(
        [
            SimpleNamespace(
                role="assistant",
                content="Search for these?\n!!! Madrid",
            )
        ]
    )
    job_search_repo = FakeJobSearchRepository()
    graph = FakeGraph(["Please restate"])
    _patch_service(monkeypatch, chat_repo, job_search_repo, graph)

    async def fake_check(user_id, last_assistant_message, user_message, db):
        return ConfirmationCheckPayload(
            confirmed=True,
            titles=["!!!"],
            places=["Madrid"],
        )

    monkeypatch.setattr(job_search_service, "check_job_search_confirmation", fake_check)

    _run(
        job_search_service.stream_job_search(
            uuid4(),
            chat_repo.conversation.id,
            "yes",
            None,
            object(),
        )
    )

    assert job_search_repo.saved == []
    assert graph.called is True
    history = graph.states[0]["message_history"]
    assert isinstance(history[-2], SystemMessage)
    assert history[-2].content == RESTATE_INSTRUCTION


def test_first_user_message_skips_confirmation_check(monkeypatch):
    chat_repo = FakeChatRepository()
    job_search_repo = FakeJobSearchRepository()
    graph = FakeGraph(["Which city do you want to search in?"])
    _patch_service(monkeypatch, chat_repo, job_search_repo, graph)

    async def fake_check(user_id, last_assistant_message, user_message, db):
        raise AssertionError("Confirmation check must not run on the first message")

    monkeypatch.setattr(job_search_service, "check_job_search_confirmation", fake_check)

    _run(
        job_search_service.stream_job_search(
            uuid4(),
            chat_repo.conversation.id,
            "Software Developer",
            None,
            object(),
        )
    )

    assert graph.called is True
    assert job_search_repo.saved == []


def test_check_limit_exceeded_returns_error_without_stream(monkeypatch):
    chat_repo = FakeChatRepository(
        [
            SimpleNamespace(
                role="assistant",
                content="Search for these?\nSoftware Developer Madrid",
            )
        ]
    )
    job_search_repo = FakeJobSearchRepository()
    graph = FakeGraph(["should not stream"])
    _patch_service(monkeypatch, chat_repo, job_search_repo, graph)

    async def fake_check(user_id, last_assistant_message, user_message, db):
        raise LimitExceededError("Daily request limit reached")

    monkeypatch.setattr(job_search_service, "check_job_search_confirmation", fake_check)

    events = _run(
        job_search_service.stream_job_search(
            uuid4(),
            chat_repo.conversation.id,
            "yes",
            None,
            object(),
        )
    )

    assert events == [
        job_search_service.StreamEvent(kind="token", text="Daily request limit reached")
    ]
    assert graph.called is False
    assert job_search_repo.saved == []
    assert chat_repo.added[-1].content == "Daily request limit reached"
