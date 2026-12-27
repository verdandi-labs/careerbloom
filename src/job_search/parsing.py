import json

from pydantic import ValidationError

from job_search.schemas import JobSearchPayload


class JobSearchOutputError(ValueError):
    pass


def parse_job_search_json(text: str) -> JobSearchPayload:
    raw = text.strip() if isinstance(text, str) else ""
    if not raw or not raw.startswith("{") or not raw.endswith("}"):
        raise JobSearchOutputError("Output must contain only a JSON object")
    try:
        data = json.loads(raw)
    except json.JSONDecodeError as exc:
        raise JobSearchOutputError("Output is not valid JSON") from exc
    if not isinstance(data, dict):
        raise JobSearchOutputError("Output must be a JSON object")
    try:
        return JobSearchPayload.model_validate(data)
    except ValidationError as exc:
        raise JobSearchOutputError("Output failed validation") from exc
