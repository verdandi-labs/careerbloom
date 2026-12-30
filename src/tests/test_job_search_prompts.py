from prompts.job_search import RESTATE_INSTRUCTION, SYSTEM_PROMPT


def test_job_search_prompt_rejects_punctuation_only_titles():
    assert "A job title must contain real words naming a role" in SYSTEM_PROMPT
    assert (
        "Never treat punctuation, symbols, emojis, or empty text as a title"
        in SYSTEM_PROMPT
    )
    assert "Ask for a clear job title instead" in SYSTEM_PROMPT


def test_job_search_prompt_uses_conversational_confirmation():
    assert "Show one search per line in plain text as: <title> <place>" in SYSTEM_PROMPT
    assert "last 24 hours" in SYSTEM_PROMPT
    assert "Search for these?" in SYSTEM_PROMPT
    assert "Show LinkedIn searches button" not in SYSTEM_PROMPT
    assert "click" not in SYSTEM_PROMPT.lower()
    assert "restate" in RESTATE_INSTRUCTION.lower()
