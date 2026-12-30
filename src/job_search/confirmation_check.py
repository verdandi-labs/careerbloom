import json
from uuid import UUID

from langchain_core.messages import BaseMessage, HumanMessage, SystemMessage
from langchain_openai import ChatOpenAI
from pydantic import BaseModel, ConfigDict, Field, ValidationError
from sqlalchemy.ext.asyncio import AsyncSession

from config import get_settings
from job_search.constants import MAX_PLACES, MAX_TITLES
from llm.security import check_daily_limits, register_request
from prompts.base import SAFETY

CONFIRMATION_CHECK_MODEL = "openai/gpt-oss-20b"
CONFIRMATION_CHECK_MAX_TOKENS = 300
CONFIRMATION_CHECK_TIMEOUT_SECONDS = 15

CONFIRMATION_CHECK_PROMPT = (
    """
You check whether a user confirmed the searches in the assistant's most recent message.

Return only a single JSON object with exactly these keys:
{"confirmed": true, "titles": ["..."], "places": ["..."]}

Set confirmed to true only when the user clearly agrees to the complete list of job titles and places in the assistant's most recent message.
Accept short clear agreement when the most recent assistant message asks whether to search for that list, for example yes, okay, go ahead, or looks good.
Set confirmed to false when the user adds, removes, changes, questions, rejects, or ignores any title or place.
Set confirmed to false when the assistant's most recent message does not propose a list of job titles and places.
When confirmed is true, extract the exact titles and places from the assistant's most recent message.
Use only a clean job title and a city or Europe for each value.
Never treat punctuation, symbols, emojis, or empty text as a title or place.
Return at most 3 titles and at most 2 places.
Never include URLs, explanations, markdown fences, or any text outside the JSON object.
If no valid title or place is present in the assistant's most recent message, set confirmed to false and return empty lists.
"""
    + SAFETY
)


class ConfirmationCheckError(ValueError):
    pass


class ConfirmationCheckPayload(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    confirmed: bool
    titles: list[str] = Field(..., max_length=MAX_TITLES)
    places: list[str] = Field(..., max_length=MAX_PLACES)


def parse_confirmation_check_json(text: str) -> ConfirmationCheckPayload:
    raw = text.strip() if isinstance(text, str) else ""
    if not raw or not raw.startswith("{") or not raw.endswith("}"):
        raise ConfirmationCheckError("Output must contain only a JSON object")
    try:
        data = json.loads(raw)
    except json.JSONDecodeError as exc:
        raise ConfirmationCheckError("Output is not valid JSON") from exc
    if not isinstance(data, dict):
        raise ConfirmationCheckError("Output must be a JSON object")
    try:
        return ConfirmationCheckPayload.model_validate(data)
    except ValidationError as exc:
        raise ConfirmationCheckError("Output failed validation") from exc


def build_confirmation_check_prompt(
    last_assistant_message: str, user_message: str
) -> list[BaseMessage]:
    return [
        SystemMessage(CONFIRMATION_CHECK_PROMPT),
        HumanMessage(
            content=(
                "<last_assistant_message>\n"
                f"{last_assistant_message}\n"
                "</last_assistant_message>\n"
                "<new_user_message>\n"
                f"{user_message}\n"
                "</new_user_message>"
            )
        ),
    ]


def _build_client() -> ChatOpenAI:
    settings = get_settings()
    return ChatOpenAI(
        api_key=settings.GROQ_API_KEY,
        base_url=settings.GROQ_BASE_URL,
        model=CONFIRMATION_CHECK_MODEL,
        max_tokens=CONFIRMATION_CHECK_MAX_TOKENS,
        reasoning_effort="low",
        timeout=CONFIRMATION_CHECK_TIMEOUT_SECONDS,
        max_retries=0,
        model_kwargs={"response_format": {"type": "json_object"}},
    )


async def check_job_search_confirmation(
    user_id: UUID,
    last_assistant_message: str,
    user_message: str,
    db: AsyncSession,
) -> ConfirmationCheckPayload:
    await check_daily_limits(str(user_id), db)
    client = _build_client()
    try:
        response = await client.ainvoke(
            build_confirmation_check_prompt(last_assistant_message, user_message)
        )
    except Exception as exc:
        raise ConfirmationCheckError("Confirmation check failed") from exc

    usage = response.usage_metadata or {}
    await register_request(str(user_id), usage.get("total_tokens", 0), db)
    if not isinstance(response.content, str):
        raise ConfirmationCheckError("Output must be text")
    return parse_confirmation_check_json(response.content)
