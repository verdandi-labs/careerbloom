import re

from pydantic import BaseModel, field_validator

APPLICATION_FIELD_MAX_LENGTH = 60
_ALLOWED_FIELD_CHARS = re.compile(r"^[A-Za-z\s&.,'()/\-]+$")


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
    pass
