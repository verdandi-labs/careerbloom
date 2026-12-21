import re
from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field, field_validator, model_validator

from shared.constants import APPLICATION_NOTES_MAX_LENGTH, DEFAULT_APPLICATION_STATUS

APPLICATION_FIELD_MAX_LENGTH = 60
_ALLOWED_FIELD_CHARS = re.compile(r"^[A-Za-z\s&.,'()/\-]+$")

ApplicationStatus = Literal["applied", "contacted", "interview", "closed"]


def normalize_application_field(value: str, label: str) -> str:
    trimmed = value.strip()
    if not trimmed:
        raise ValueError(f"{label} is required")
    if len(trimmed) > APPLICATION_FIELD_MAX_LENGTH:
        raise ValueError(
            f"{label} must be at most {APPLICATION_FIELD_MAX_LENGTH} characters"
        )
    if not _ALLOWED_FIELD_CHARS.fullmatch(trimmed):
        raise ValueError(
            f"{label} can only contain letters, spaces and common punctuation"
        )
    return trimmed


def normalize_notes(value: str | None) -> str | None:
    if value is None:
        return None
    trimmed = value.strip()
    if len(trimmed) > APPLICATION_NOTES_MAX_LENGTH:
        raise ValueError(
            f"Notes must be at most {APPLICATION_NOTES_MAX_LENGTH} characters"
        )
    return trimmed or None


class ApplicationFields(BaseModel):
    job_title: str
    company_name: str

    @field_validator("job_title")
    @classmethod
    def _validate_job_title(cls, value: str) -> str:
        return normalize_application_field(value, "Job title")

    @field_validator("company_name")
    @classmethod
    def _validate_company_name(cls, value: str) -> str:
        return normalize_application_field(value, "Company name")


class ApplicationCreate(ApplicationFields):
    status: ApplicationStatus = DEFAULT_APPLICATION_STATUS
    notes: str | None = None

    @field_validator("notes")
    @classmethod
    def _validate_notes(cls, value: str | None) -> str | None:
        return normalize_notes(value)


class ApplicationUpdate(BaseModel):
    job_title: str | None = None
    company_name: str | None = None
    status: ApplicationStatus | None = None
    notes: str | None = None

    @field_validator("job_title")
    @classmethod
    def _validate_job_title(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return normalize_application_field(value, "Job title")

    @field_validator("company_name")
    @classmethod
    def _validate_company_name(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return normalize_application_field(value, "Company name")

    @field_validator("notes")
    @classmethod
    def _validate_notes(cls, value: str | None) -> str | None:
        return normalize_notes(value)

    @model_validator(mode="after")
    def _validate_update(self) -> ApplicationUpdate:
        if not self.model_fields_set:
            raise ValueError("At least one field is required")
        for field, label in (
            ("job_title", "Job title"),
            ("company_name", "Company name"),
            ("status", "Status"),
        ):
            if field in self.model_fields_set and getattr(self, field) is None:
                raise ValueError(f"{label} cannot be null")
        return self


class ApplicationResponse(BaseModel):
    application_id: UUID = Field(validation_alias="id")
    job_title: str
    company_name: str
    status: ApplicationStatus
    notes: str | None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}
