from uuid import UUID

from langchain_core.messages import AIMessage, HumanMessage, SystemMessage
from sqlalchemy.ext.asyncio import AsyncSession

from chat.models import ChatMessage
from chat.repository import ChatRepository
from cv.repository import CvRepository
from job_search.parsing import JobSearchOutputError, parse_job_search_json
from job_search.repository import JobSearchRepository
from job_search.schemas import JobSearchLink, JobSearchSuggestion
from job_search.urls import (
    InvalidSearchItemsError,
    build_search_url,
    validate_items,
)
from llm.fallback import AllModelsUnavailableError, run_invoke_with_fallback
from llm.security import LimitExceededError
from prompts.job_search import CONFIRMATION_SYSTEM_PROMPT

FALLBACK_MESSAGE = (
    "I couldn't prepare your searches yet. Please confirm the job title and the "
    "city or Europe in the chat, then try again"
)
SUCCESS_MESSAGE = "Here are your LinkedIn searches for the last 24 hours"


class ConversationNotFoundError(ValueError):
    pass


async def _store_fallback(
    chat_repo: ChatRepository, user_id: UUID, conversation_id: UUID
) -> ChatMessage:
    return await chat_repo.add_message(
        user_id, conversation_id, "assistant", FALLBACK_MESSAGE
    )


async def confirm_job_search(
    user_id: UUID,
    conversation_id: UUID,
    selected_model: str | None,
    db: AsyncSession,
) -> ChatMessage:
    chat_repo = ChatRepository(db)
    conversation = await chat_repo.get_conversation(user_id, conversation_id)
    if conversation is None or str(conversation.feature) != "job_search":
        raise ConversationNotFoundError("Conversation not found")

    messages = await chat_repo.get_messages(user_id, conversation_id)
    if not any(m.role == "user" for m in messages):
        return await _store_fallback(chat_repo, user_id, conversation_id)

    history = [
        HumanMessage(content=m.content)
        if m.role == "user"
        else AIMessage(content=m.content)
        for m in messages
    ]
    cv = await CvRepository(db).get_current_cv(user_id)
    headline = cv.headline or "Not provided"

    prompt = [
        SystemMessage(CONFIRMATION_SYSTEM_PROMPT),
        HumanMessage(content=f"CV headline: {headline}"),
        *history,
        HumanMessage(
            content=(
                "The user clicked the Show LinkedIn searches button, which is "
                "their explicit confirmation. Return only the JSON object for the "
                "confirmed titles and places now."
            )
        ),
    ]

    try:
        response = await run_invoke_with_fallback(
            prompt=prompt,
            user_id=str(user_id),
            db=db,
            selected_model=selected_model,
        )
    except AllModelsUnavailableError, LimitExceededError:
        return await _store_fallback(chat_repo, user_id, conversation_id)

    try:
        payload = parse_job_search_json(response.text)
        titles, places = validate_items(payload.titles, payload.places)
    except JobSearchOutputError, InvalidSearchItemsError:
        return await _store_fallback(chat_repo, user_id, conversation_id)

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
    return await chat_repo.add_message(
        user_id,
        conversation_id,
        "assistant",
        SUCCESS_MESSAGE,
        suggestion=suggestion,
    )
