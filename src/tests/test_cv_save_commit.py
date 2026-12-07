import asyncio
from types import SimpleNamespace
from uuid import uuid4

import cv.router as cv_router
from cv.schemas import CvData, CvRawText


class FakeRepo:
    def __init__(self, db):
        self.db = db

    async def count_uploads(self, _user_id):
        return 0

    async def create_upload(self, _user_id, _data):
        self.db.flushed = True


class FakeDB:
    def __init__(self):
        self.flushed = False
        self.committed = False

    async def commit(self):
        assert self.flushed, "commit ran before any write was flushed"
        self.committed = True


async def _fake_parse(_text, _user_id, _db):
    return CvData(full_name="Ada Lovelace")


def _run_save(monkeypatch):
    monkeypatch.setattr(cv_router, "parse_all_sections", _fake_parse)
    monkeypatch.setattr(cv_router, "CvRepository", FakeRepo)

    db = FakeDB()
    user = SimpleNamespace(user_id=uuid4(), onboarding=False)
    request = SimpleNamespace(state=SimpleNamespace())
    body = CvRawText(text="Ada Lovelace mathematician and writer")

    async def run():
        save = getattr(cv_router.save_cv, "__wrapped__", cv_router.save_cv)
        response = await save(request, body, user, db)
        done_committed = None
        done_count = 0
        async for chunk in response.body_iterator:
            text = (
                chunk.decode() if isinstance(chunk, (bytes, bytearray)) else str(chunk)
            )
            if '"done": true' in text:
                done_count += 1
                done_committed = db.committed
        return db, user, done_committed, done_count

    return asyncio.run(run())


def test_save_commits_before_done(monkeypatch):
    db, user, done_committed, done_count = _run_save(monkeypatch)

    assert done_count == 1
    assert done_committed is True, "done was sent before the write was committed"
    assert db.committed is True
    assert user.onboarding is True
