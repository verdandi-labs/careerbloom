import re

BLOCKED_OUTPUT_MESSAGE = "I couldn't finish that response safely. Please try again"

_FORBIDDEN_OUTPUT_RE = re.compile(
    r"https?://|www\.|linkedin\.com|```|\{\s{0,8}\"|\[\s{0,8}[\"{\[]",
    re.IGNORECASE,
)
_HOLDBACK = 24


class JobSearchStreamGuard:
    def __init__(self) -> None:
        self._buffer = ""
        self.blocked = False

    def feed(self, chunk: str) -> str:
        if self.blocked:
            return ""
        self._buffer += chunk
        if _FORBIDDEN_OUTPUT_RE.search(self._buffer):
            self.blocked = True
            self._buffer = ""
            return ""
        if len(self._buffer) <= _HOLDBACK:
            return ""
        safe = self._buffer[:-_HOLDBACK]
        self._buffer = self._buffer[-_HOLDBACK:]
        return safe

    def finish(self) -> str:
        if self.blocked:
            self._buffer = ""
            return ""
        safe = self._buffer
        self._buffer = ""
        return safe
