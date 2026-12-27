import pytest

from job_search.parsing import JobSearchOutputError, parse_job_search_json


def test_parse_job_search_json_accepts_only_json_object():
    payload = parse_job_search_json(
        '  {"titles": ["Software Developer"], "places": ["Madrid"]}  '
    )
    assert payload.titles == ["Software Developer"]
    assert payload.places == ["Madrid"]


@pytest.mark.parametrize(
    "text",
    [
        "",
        "not json",
        '```json\n{"titles": ["Developer"], "places": ["Madrid"]}\n```',
        'Here is the JSON: {"titles": ["Developer"], "places": ["Madrid"]}',
        '{"titles": ["Developer"], "places": ["Madrid"]} extra',
        '{"titles": [], "places": ["Madrid"]}',
        '{"titles": ["Developer"], "places": []}',
        '{"titles": ["Developer"], "places": ["Madrid"], "url": "https://example.com"}',
        '{"titles": ["One", "Two", "Three", "Four"], "places": ["Madrid"]}',
        '{"titles": ["Developer"], "places": ["Madrid", "Barcelona", "Valencia"]}',
        '{"titles": "Developer", "places": ["Madrid"]}',
        '["Developer"]',
    ],
)
def test_parse_job_search_json_rejects_invalid_output(text):
    with pytest.raises(JobSearchOutputError):
        parse_job_search_json(text)
