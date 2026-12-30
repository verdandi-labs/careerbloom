from datetime import UTC, datetime
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from job_search.constants import MAX_JOB_SEARCHES
from shared.models.job_search import JobSearch
from shared.models.user import User


class JobSearchRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def create_or_rotate(
        self, user_id: UUID, titles: list[str], places: list[str]
    ) -> JobSearch:
        await self.db.execute(
            select(User.user_id).where(User.user_id == user_id).with_for_update()
        )
        result = await self.db.execute(
            select(JobSearch)
            .where(JobSearch.user_id == user_id)
            .order_by(JobSearch.created_at.asc())
        )
        rows = list(result.scalars().all())
        if len(rows) >= MAX_JOB_SEARCHES:
            oldest = rows[0]
            oldest.titles = titles
            oldest.places = places
            oldest.created_at = datetime.now(UTC)
            await self.db.flush()
            return oldest
        job_search = JobSearch(user_id=user_id, titles=titles, places=places)
        self.db.add(job_search)
        await self.db.flush()
        return job_search
