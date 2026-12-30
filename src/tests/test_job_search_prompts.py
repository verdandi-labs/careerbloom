from prompts.job_search import SYSTEM_PROMPT


def test_job_search_prompt_rejects_punctuation_only_titles():
    assert "A job title must contain real words naming a role" in SYSTEM_PROMPT
    assert (
        "Never treat punctuation, symbols, emojis, or empty text as a title"
        in SYSTEM_PROMPT
    )
    assert "Ask for a clear job title instead" in SYSTEM_PROMPT
