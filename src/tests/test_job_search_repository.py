import asyncio
from collections import deque
from datetime import UTC, datetime, timedelta
from uuid import uuid4

from sqlalchemy.dialects import postgresql

from job_search.repository import JobSearchRepository
from shared.models.job_search import JobSearch


class FakeResult:
    def __init__(self, rows=()):
        self.rows = list(rows)

    def scalars(self):
        return self

    def all(self):
        return self.rows


class FakeSession:
    def __init__(self, results):
        self.results = deque(results)
        self.statements = []
        self.added = []

    async def execute(self, statement):
        self.statements.append(statement)
        return self.results.popleft()

    def add(self, instance):
        self.added.append(instance)

    async def flush(self):
        return None


def _sql(statement):
    return str(statement.compile(dialect=postgresql.dialect()))


def test_create_or_rotate_locks_user_row_before_reading():
    user_id = uuid4()
    session = FakeSession([FakeResult(), FakeResult()])
    repo = JobSearchRepository(session)

    result = asyncio.run(repo.create_or_rotate(user_id, ["Developer"], ["Madrid"]))

    lock_sql = _sql(session.statements[0])
    assert "FROM users" in lock_sql
    assert "FOR UPDATE" in lock_sql
    assert isinstance(result, JobSearch)
    assert session.added == [result]


def test_create_or_rotate_updates_oldest_when_limit_reached():
    user_id = uuid4()
    oldest = JobSearch(
        user_id=user_id,
        titles=["Old"],
        places=["Madrid"],
        created_at=datetime.now(UTC) - timedelta(days=7),
    )
    newer = JobSearch(
        user_id=user_id,
        titles=["Newer"],
        places=["Barcelona"],
        created_at=datetime.now(UTC),
    )
    rows = [oldest, *[newer for _ in range(6)]]
    session = FakeSession([FakeResult([user_id]), FakeResult(rows)])
    repo = JobSearchRepository(session)

    result = asyncio.run(repo.create_or_rotate(user_id, ["Developer"], ["Valencia"]))

    assert result is oldest
    assert result.titles == ["Developer"]
    assert result.places == ["Valencia"]
    assert session.added == []
