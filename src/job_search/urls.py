import re
from urllib.parse import quote

from job_search.constants import (
    MAX_PLACE_LENGTH,
    MAX_PLACES,
    MAX_TITLE_LENGTH,
    MAX_TITLES,
)

LINKEDIN_SEARCH_URL = (
    "https://www.linkedin.com/jobs/search-results/?keywords={keywords}&f_TPR=r86400"
)

_STRIP_RE = re.compile(r"""["'“”‘’()&#?|\x00-\x1f\x7f]""")
_WHITESPACE_RE = re.compile(r"\s+")


class InvalidSearchItemsError(ValueError):
    pass


def _clean_value(value: str, max_length: int, label: str) -> str:
    if not isinstance(value, str):
        raise InvalidSearchItemsError(f"{label} must be text")
    cleaned = _STRIP_RE.sub("", value)
    cleaned = _WHITESPACE_RE.sub(" ", cleaned).strip()
    if not cleaned:
        raise InvalidSearchItemsError(f"{label} cannot be empty")
    cleaned = cleaned[:max_length].strip()
    if not cleaned:
        raise InvalidSearchItemsError(f"{label} cannot be empty")
    if not any(char.isalnum() for char in cleaned):
        raise InvalidSearchItemsError(f"{label} must contain letters or numbers")
    return cleaned


def _validate_list(
    values: list[str], max_count: int, max_length: int, label: str
) -> list[str]:
    if not isinstance(values, list):
        raise InvalidSearchItemsError(f"{label} must be a list")
    if not 1 <= len(values) <= max_count:
        raise InvalidSearchItemsError(f"{label} must contain 1 to {max_count} items")
    cleaned: list[str] = []
    seen: set[str] = set()
    for value in values:
        item = _clean_value(value, max_length, label)
        key = item.casefold()
        if key in seen:
            continue
        seen.add(key)
        cleaned.append(item)
    return cleaned


def validate_items(titles: list[str], places: list[str]) -> tuple[list[str], list[str]]:
    return (
        _validate_list(titles, MAX_TITLES, MAX_TITLE_LENGTH, "titles"),
        _validate_list(places, MAX_PLACES, MAX_PLACE_LENGTH, "places"),
    )


def build_search_url(title: str, place: str) -> str:
    keywords = quote(f"{title} {place}", safe="")
    return LINKEDIN_SEARCH_URL.format(keywords=keywords)
