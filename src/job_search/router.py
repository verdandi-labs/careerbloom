from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.ext.asyncio import AsyncSession

from career_direction.repository import CareerDirectionRepository
from chat.schemas import MessageResponse
from job_search.confirmation import ConversationNotFoundError, confirm_job_search
from job_search.schemas import (
    ExplainerSeenResponse,
    JobSearchConfirmRequest,
    JobSearchStatusResponse,
)
from shared.deps import get_current_user, get_db_for_current_user
from shared.limiter import limiter
from shared.models.user import User

router = APIRouter(prefix="/job-search", tags=["job-search"])


@router.get("/status", response_model=JobSearchStatusResponse)
async def get_job_search_status(
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db_for_current_user)],
):
    career_direction = await CareerDirectionRepository(db).get_latest(user.user_id)
    return JobSearchStatusResponse(
        explainer_seen=bool(user.job_search_explainer_seen),
        has_career_direction=career_direction is not None,
    )


@router.post("/explainer-seen", response_model=ExplainerSeenResponse)
@limiter.limit("30/minute")
async def mark_explainer_seen(
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db_for_current_user)],
):
    user.job_search_explainer_seen = True
    await db.commit()
    return ExplainerSeenResponse(explainer_seen=True)


@router.post("/confirm", response_model=MessageResponse)
@limiter.limit("30/minute")
async def confirm(
    request: Request,
    body: JobSearchConfirmRequest,
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db_for_current_user)],
):
    try:
        message = await confirm_job_search(
            user.user_id,
            body.conversation_id,
            body.selected_model,
            db,
        )
    except ConversationNotFoundError:
        raise HTTPException(status_code=404, detail="Conversation not found")
    await db.commit()
    return MessageResponse.model_validate(message)
