import pytest

from job_search.constants import MAX_PLACE_LENGTH, MAX_TITLE_LENGTH
from job_search.urls import (
    InvalidSearchItemsError,
    build_search_url,
    validate_items,
)


def test_build_search_url():
    assert build_search_url("Customer Service Representative", "Madrid") == (
        "https://www.linkedin.com/jobs/search-results/"
        "?keywords=Customer%20Service%20Representative%20Madrid&f_TPR=r86400"
    )


def test_build_search_url_encodes_accents():
    assert build_search_url("Software Developer", "Málaga") == (
        "https://www.linkedin.com/jobs/search-results/"
        "?keywords=Software%20Developer%20M%C3%A1laga&f_TPR=r86400"
    )
    assert build_search_url("Designer", "Sevilla") == (
        "https://www.linkedin.com/jobs/search-results/"
        "?keywords=Designer%20Sevilla&f_TPR=r86400"
    )


def test_validate_items_cleans_whitespace_and_characters():
    titles, places = validate_items(
        ['"Software" (Developer) & Ops? #1 | Flutter'],
        ["  New   York  "],
    )
    assert titles == ["Software Developer Ops 1 Flutter"]
    assert places == ["New York"]


def test_validate_items_caps_lengths():
    titles, places = validate_items(["A" * 100], ["B" * 100])
    assert titles == ["A" * MAX_TITLE_LENGTH]
    assert places == ["B" * MAX_PLACE_LENGTH]


@pytest.mark.parametrize(
    ("titles", "places"),
    [
        ([], ["Madrid"]),
        (["One", "Two", "Three", "Four"], ["Madrid"]),
        (["Developer"], []),
        (["Developer"], ["Madrid", "Barcelona", "Valencia"]),
        (["   "], ["Madrid"]),
        (["!!!"], ["Madrid"]),
        (["Developer"], ["&#?"]),
        (["Developer"], ["!!!"]),
    ],
)
def test_validate_items_rejects_invalid_values(titles, places):
    with pytest.raises(InvalidSearchItemsError):
        validate_items(titles, places)
