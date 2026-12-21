import asyncio
from datetime import UTC, datetime
from types import SimpleNamespace
from uuid import uuid4

import pytest
from pydantic import ValidationError
from sqlalchemy.dialects import postgresql

from applications.repository import ApplicationRepository
from applications.schemas import (
    ApplicationCreate,
    ApplicationResponse,
    ApplicationUpdate,
)
from shared.models.applications import Application


class FakeResult:
    def __init__(self, one=None, many=None):
        self.one = one
        self.many = many or []

    def scalar_one_or_none(self):
        return self.one

    def scalars(self):
        return self

    def all(self):
        return self.many


class FakeDB:
    def __init__(self, result=None):
        self.result = result or FakeResult()
        self.statements = []
        self.added = []
        self.deleted = []
        self.flushed = 0

    async def execute(self, statement):
        self.statements.append(statement)
        return self.result

    def add(self, obj):
        self.added.append(obj)

    async def delete(self, obj):
        self.deleted.append(obj)

    async def flush(self):
        self.flushed += 1


def _sql(statement):
    return str(
        statement.compile(
            dialect=postgresql.dialect(),
            compile_kwargs={"literal_binds": True},
        )
    )


def test_get_all_scopes_to_user_and_orders_by_updated_at_desc():
    user_id = uuid4()
    now = datetime.now(UTC)
    newer = SimpleNamespace(id=uuid4(), updated_at=now)
    older = SimpleNamespace(id=uuid4(), updated_at=now)
    db = FakeDB(FakeResult(many=[newer, older]))

    applications = asyncio.run(ApplicationRepository(db).get_all(user_id))

    assert applications == [newer, older]
    sql = _sql(db.statements[0])
    assert "applications.user_id =" in sql
    assert "ORDER BY applications.updated_at DESC, applications.created_at DESC" in sql


def test_get_by_id_scopes_to_user():
    user_id = uuid4()
    application_id = uuid4()
    expected = SimpleNamespace(id=application_id)
    db = FakeDB(FakeResult(one=expected))

    application = asyncio.run(
        ApplicationRepository(db).get_by_id(user_id, application_id)
    )

    assert application is expected
    sql = _sql(db.statements[0])
    assert "applications.id =" in sql
    assert "applications.user_id =" in sql


def test_update_ignores_other_users_and_refreshes_updated_at():
    user_id = uuid4()
    application_id = uuid4()
    other_user_db = FakeDB(FakeResult(one=None))

    updated = asyncio.run(
        ApplicationRepository(other_user_db).update(
            user_id, application_id, {"status": "interview"}
        )
    )

    assert updated is None
    assert other_user_db.flushed == 0
    sql = _sql(other_user_db.statements[0])
    assert "applications.id =" in sql
    assert "applications.user_id =" in sql

    old_time = datetime(2026, 1, 1, tzinfo=UTC)
    application = Application(
        id=application_id,
        user_id=user_id,
        job_title="Product Designer",
        company_name="Figma",
        status="applied",
        notes=None,
        created_at=old_time,
        updated_at=old_time,
    )
    db = FakeDB(FakeResult(one=application))

    updated = asyncio.run(
        ApplicationRepository(db).update(
            user_id,
            application_id,
            {"status": "interview", "notes": "Offer received"},
        )
    )

    assert updated is application
    assert application.status == "interview"
    assert application.notes == "Offer received"
    assert application.updated_at > old_time
    assert db.flushed == 1


def test_delete_ignores_other_users():
    user_id = uuid4()
    application_id = uuid4()
    db = FakeDB(FakeResult(one=None))

    deleted = asyncio.run(ApplicationRepository(db).delete(user_id, application_id))

    assert deleted is False
    assert db.deleted == []
    sql = _sql(db.statements[0])
    assert "applications.id =" in sql
    assert "applications.user_id =" in sql


def test_create_scopes_to_user_and_applies_tracking_defaults():
    user_id = uuid4()
    db = FakeDB(FakeResult(one=None))

    application = asyncio.run(
        ApplicationRepository(db).create_if_not_duplicate(
            user_id,
            "Product Designer",
            "Figma",
            status="contacted",
            notes="Recruiter call",
        )
    )

    assert application.user_id == user_id
    assert application.job_title == "Product Designer"
    assert application.company_name == "Figma"
    assert application.status == "contacted"
    assert application.notes == "Recruiter call"
    assert application.updated_at is not None
    assert db.added == [application]
    assert db.flushed == 1
    sql = _sql(db.statements[0])
    assert "applications.user_id =" in sql
    assert "applications.job_title =" in sql
    assert "applications.company_name =" in sql
    assert "applications.created_at >=" in sql

    duplicate = Application(
        id=uuid4(),
        user_id=user_id,
        job_title="Product Designer",
        company_name="Figma",
        status="applied",
    )
    duplicate_db = FakeDB(FakeResult(one=duplicate))

    result = asyncio.run(
        ApplicationRepository(duplicate_db).create_if_not_duplicate(
            user_id,
            "Product Designer",
            "Figma",
        )
    )

    assert result is None
    assert duplicate_db.added == []
    assert duplicate_db.flushed == 0


def test_create_validates_fields_and_normalizes_input():
    application = ApplicationCreate(
        job_title="  Product Designer  ",
        company_name="  O'Reilly & Co.  ",
        notes="  Interview 2  ",
    )

    assert application.job_title == "Product Designer"
    assert application.company_name == "O'Reilly & Co."
    assert application.status == "applied"
    assert application.notes == "Interview 2"

    blank_notes = ApplicationCreate(
        job_title="Product Designer",
        company_name="Figma",
        notes="   ",
    )
    assert blank_notes.notes is None

    max_notes = ApplicationCreate(
        job_title="Product Designer",
        company_name="Figma",
        notes="x" * 300,
    )
    assert len(max_notes.notes or "") == 300


@pytest.mark.parametrize(
    "kwargs",
    [
        {"job_title": "", "company_name": "Figma"},
        {"job_title": "Product Designer", "company_name": ""},
        {"job_title": "Product Designer 2", "company_name": "Figma"},
        {"job_title": "Product Designer", "company_name": "Figma!"},
        {"job_title": "x" * 61, "company_name": "Figma"},
    ],
)
def test_create_rejects_invalid_role_and_company(kwargs):
    with pytest.raises(ValidationError):
        ApplicationCreate(**kwargs)


def test_create_rejects_invalid_status_and_long_notes():
    with pytest.raises(ValidationError):
        ApplicationCreate(
            job_title="Product Designer",
            company_name="Figma",
            status="offer",
        )

    with pytest.raises(ValidationError):
        ApplicationCreate(
            job_title="Product Designer",
            company_name="Figma",
            notes="x" * 301,
        )


def test_update_validates_partial_fields_and_null_rules():
    update = ApplicationUpdate(status="closed")
    assert update.model_dump(exclude_unset=True) == {"status": "closed"}

    cleared_notes = ApplicationUpdate(notes=None)
    assert cleared_notes.model_dump(exclude_unset=True) == {"notes": None}

    for kwargs in (
        {},
        {"status": None},
        {"job_title": None},
        {"company_name": None},
        {"job_title": ""},
        {"company_name": "Figma 2"},
        {"status": "offer"},
        {"notes": "x" * 301},
    ):
        with pytest.raises(ValidationError):
            ApplicationUpdate(**kwargs)


def test_response_maps_model_id_to_application_id():
    application_id = uuid4()
    now = datetime.now(UTC)
    response = ApplicationResponse.model_validate(
        SimpleNamespace(
            id=application_id,
            job_title="Product Designer",
            company_name="Figma",
            status="applied",
            notes=None,
            created_at=now,
            updated_at=now,
        )
    )

    assert response.application_id == application_id
    assert response.model_dump()["application_id"] == application_id
