from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from job_search.constants import MAX_PLACES, MAX_TITLES


class JobSearchPayload(BaseModel):
    model_config = ConfigDict(extra="forbid")

    titles: list[str] = Field(..., min_length=1, max_length=MAX_TITLES)
    places: list[str] = Field(..., min_length=1, max_length=MAX_PLACES)


class JobSearchConfirmRequest(BaseModel):
    conversation_id: UUID
    selected_model: str | None = None


class JobSearchLink(BaseModel):
    title: str
    place: str
    url: str


class JobSearchSuggestion(BaseModel):
    type: Literal["job_search"] = "job_search"
    job_search_id: UUID
    titles: list[str]
    places: list[str]
    searches: list[JobSearchLink]


class JobSearchResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    job_search_id: UUID
    titles: list[str]
    places: list[str]
    created_at: datetime


class JobSearchStatusResponse(BaseModel):
    explainer_seen: bool
    has_career_direction: bool


class ExplainerSeenResponse(BaseModel):
    explainer_seen: bool
