from datetime import UTC, datetime, timedelta
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from shared.constants import DEFAULT_APPLICATION_STATUS
from shared.models.applications import Application

DUPLICATE_WINDOW_DAYS = 14
_UPDATABLE_FIELDS = ("job_title", "company_name", "status", "notes")


class ApplicationRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def get_all(self, user_id: UUID) -> list[Application]:
        result = await self.db.execute(
            select(Application)
            .where(Application.user_id == user_id)
            .order_by(Application.updated_at.desc(), Application.created_at.desc())
        )
        return list(result.scalars().all())

    async def get_by_id(
        self, user_id: UUID, application_id: UUID
    ) -> Application | None:
        result = await self.db.execute(
            select(Application).where(
                Application.id == application_id,
                Application.user_id == user_id,
            )
        )
        return result.scalar_one_or_none()

    async def create_if_not_duplicate(
        self,
        user_id: UUID,
        job_title: str,
        company_name: str,
        status: str = DEFAULT_APPLICATION_STATUS,
        notes: str | None = None,
    ) -> Application | None:
        cutoff = datetime.now(UTC) - timedelta(days=DUPLICATE_WINDOW_DAYS)
        result = await self.db.execute(
            select(Application).where(
                Application.user_id == user_id,
                Application.job_title == job_title,
                Application.company_name == company_name,
                Application.created_at >= cutoff,
            )
        )
        if result.scalar_one_or_none():
            return None
        application = Application(
            user_id=user_id,
            job_title=job_title,
            company_name=company_name,
            status=status,
            notes=notes,
            updated_at=datetime.now(UTC),
        )
        self.db.add(application)
        await self.db.flush()
        return application

    async def update(
        self,
        user_id: UUID,
        application_id: UUID,
        updates: dict[str, object],
    ) -> Application | None:
        application = await self.get_by_id(user_id, application_id)
        if application is None:
            return None
        for field in _UPDATABLE_FIELDS:
            if field in updates:
                setattr(application, field, updates[field])
        application.updated_at = datetime.now(UTC)
        await self.db.flush()
        return application

    async def delete(self, user_id: UUID, application_id: UUID) -> bool:
        application = await self.get_by_id(user_id, application_id)
        if application is None:
            return False
        await self.db.delete(application)
        await self.db.flush()
        return True
