from job_search.stream_guard import JobSearchStreamGuard


def test_guard_streams_safe_text_after_holdback():
    guard = JobSearchStreamGuard()
    text = "Let's find the right job title for your search"
    emitted = "".join(guard.feed(part) for part in [text[:10], text[10:22], text[22:]])
    emitted += guard.finish()
    assert emitted == text
    assert guard.blocked is False


def test_guard_blocks_url_split_across_chunks():
    guard = JobSearchStreamGuard()
    emitted = ""
    for chunk in ["Here is a link: https://", "www.linkedin.com/jobs/search"]:
        emitted += guard.feed(chunk)
    emitted += guard.finish()
    assert guard.blocked is True
    assert "https" not in emitted
    assert "linkedin" not in emitted


def test_guard_blocks_url_after_safe_prefix():
    guard = JobSearchStreamGuard()
    prefix = "This is a long safe explanation that should stream before the forbidden link appears. "
    emitted = guard.feed(prefix)
    emitted += guard.feed("See https://www.linkedin.com/jobs")
    emitted += guard.finish()
    assert guard.blocked is True
    assert "https" not in emitted
    assert "linkedin" not in emitted


def test_guard_blocks_json_split_across_chunks():
    guard = JobSearchStreamGuard()
    emitted = ""
    for chunk in ["  {", '"titles": ', '["Developer"]}']:
        emitted += guard.feed(chunk)
    emitted += guard.finish()
    assert guard.blocked is True
    assert emitted == ""


def test_guard_blocks_markdown_json_fence():
    guard = JobSearchStreamGuard()
    emitted = guard.feed('```json\n{"titles": ["Developer"]}\n```')
    emitted += guard.finish()
    assert guard.blocked is True
    assert emitted == ""


def test_guard_flushes_safe_text_at_finish():
    guard = JobSearchStreamGuard()
    emitted = guard.feed("Visit")
    emitted += guard.finish()
    assert emitted == "Visit"
    assert guard.blocked is False
