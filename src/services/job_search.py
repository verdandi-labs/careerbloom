import logging
from collections.abc import AsyncIterator
from uuid import UUID

from langchain_core.messages import AIMessage, HumanMessage, SystemMessage
from langchain_core.runnables import RunnableConfig
from sqlalchemy.ext.asyncio import AsyncSession

from chat.repository import ChatRepository
from cv.repository import CvRepository
from cv.schemas import CvData
from graph.nodes import FALLBACK_STATUS_EVENT
from graph.state import CareerBloomState
from job_search.confirmation_check import (
    ConfirmationCheckError,
    check_job_search_confirmation,
)
from job_search.repository import JobSearchRepository
from job_search.schemas import JobSearchLink, JobSearchSuggestion
from job_search.stream_guard import BLOCKED_OUTPUT_MESSAGE, JobSearchStreamGuard
from job_search.urls import (
    InvalidSearchItemsError,
    build_search_url,
    validate_items,
)
from llm.security import LimitExceededError
from prompts.job_search import RESTATE_INSTRUCTION
from services.streaming import StreamEvent
from workflows.job_search import job_search_graph

logger = logging.getLogger(__name__)

SUCCESS_MESSAGE = "Here are your LinkedIn searches for the last 24 hours"


async def _save_confirmed_searches(
    user_id: UUID,
    conversation_id: UUID,
    titles: list[str],
    places: list[str],
    chat_repo: ChatRepository,
    db: AsyncSession,
) -> None:
    searches = [
        JobSearchLink(title=title, place=place, url=build_search_url(title, place))
        for title in titles
        for place in places
    ]
    saved = await JobSearchRepository(db).create_or_rotate(user_id, titles, places)
    suggestion = JobSearchSuggestion(
        job_search_id=saved.job_search_id,
        titles=titles,
        places=places,
        searches=searches,
    ).model_dump(mode="json")
    await chat_repo.add_message(
        user_id,
        conversation_id,
        "assistant",
        SUCCESS_MESSAGE,
        suggestion=suggestion,
    )


async def stream_job_search(
    user_id: UUID,
    conversation_id: UUID | None,
    message: str,
    selected_model: str | None,
    db: AsyncSession,
) -> AsyncIterator[StreamEvent]:
    chat_repo = ChatRepository(db)
    conversation = await chat_repo.get_or_create_conversation(
        user_id, feature="job_search", conversation_id=conversation_id
    )
    messages = await chat_repo.get_messages(user_id, conversation.id)
    message_history = [
        HumanMessage(content=m.content)
        if m.role == "user"
        else AIMessage(content=m.content)
        for m in messages
    ]
    message_history.append(HumanMessage(content=message))
    await chat_repo.add_message(user_id, conversation.id, "user", message)

    last_assistant = next(
        (m for m in reversed(messages) if m.role == "assistant"), None
    )
    restate_needed = False

    if last_assistant is not None:
        try:
            confirmation = await check_job_search_confirmation(
                user_id, last_assistant.content, message, db
            )
        except LimitExceededError as exc:
            error_message = str(exc)
            await chat_repo.add_message(
                user_id, conversation.id, "assistant", error_message
            )
            yield StreamEvent(kind="token", text=error_message)
            return
        except ConfirmationCheckError:
            restate_needed = True
        else:
            if confirmation.confirmed:
                try:
                    titles, places = validate_items(
                        confirmation.titles, confirmation.places
                    )
                except InvalidSearchItemsError:
                    restate_needed = True
                else:
                    await _save_confirmed_searches(
                        user_id,
                        conversation.id,
                        titles,
                        places,
                        chat_repo,
                        db,
                    )
                    yield StreamEvent(kind="token", text=SUCCESS_MESSAGE)
                    return

    if restate_needed:
        message_history.insert(-1, SystemMessage(content=RESTATE_INSTRUCTION))

    cv = await CvRepository(db).get_current_cv(user_id)
    cv_data = CvData(headline=cv.headline) if cv.headline else None

    state = CareerBloomState(
        user_id=str(user_id),
        feature="job_search",
        cv_data=cv_data,
        message_history=message_history,
        response="",
        tokens_used=0,
        model_name="",
        job_description=None,
        job_title=None,
        company_name=None,
        application_intent=None,
        career_context=None,
        retry_count=0,
    )

    config = RunnableConfig(configurable={"db": db, "selected_model": selected_model})

    full_response = ""
    stream_guard = JobSearchStreamGuard()

    async for event in job_search_graph.astream_events(
        state, config=config, version="v2"
    ):
        if event["event"] == "on_chat_model_stream":
            chunk = event["data"]["chunk"].content
            if chunk:
                safe = stream_guard.feed(chunk)
                if safe:
                    full_response += safe
                    yield StreamEvent(kind="token", text=safe)
        elif (
            event["event"] == "on_custom_event"
            and event["name"] == FALLBACK_STATUS_EVENT
        ):
            yield StreamEvent(kind="status", text=event["data"]["status"])

    safe_tail = stream_guard.finish()
    if safe_tail:
        full_response += safe_tail
        yield StreamEvent(kind="token", text=safe_tail)

    if stream_guard.blocked:
        suffix = (
            f"\n\n{BLOCKED_OUTPUT_MESSAGE}" if full_response else BLOCKED_OUTPUT_MESSAGE
        )
        full_response += suffix
        yield StreamEvent(kind="token", text=suffix)

    if full_response:
        await chat_repo.add_message(
            user_id, conversation.id, "assistant", full_response.strip()
        )
