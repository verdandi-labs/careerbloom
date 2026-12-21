from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from applications.repository import ApplicationRepository
from applications.schemas import (
    ApplicationCreate,
    ApplicationResponse,
    ApplicationUpdate,
)
from shared.deps import get_current_user, get_db_for_current_user
from shared.models.user import User

router = APIRouter(prefix="/applications", tags=["applications"])


def _parse_application_id(application_id: str) -> UUID:
    try:
        return UUID(application_id)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail="Application not found") from exc


@router.get("", response_model=list[ApplicationResponse])
async def list_applications(
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db_for_current_user)],
):
    repo = ApplicationRepository(db)
    applications = await repo.get_all(user.user_id)
    return [
        ApplicationResponse.model_validate(application) for application in applications
    ]


@router.post("", status_code=status.HTTP_201_CREATED)
async def save_application(
    body: ApplicationCreate,
    response: Response,
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db_for_current_user)],
):
    repo = ApplicationRepository(db)
    application = await repo.create_if_not_duplicate(
        user.user_id,
        body.job_title,
        body.company_name,
        status=body.status,
        notes=body.notes,
    )
    if application is None:
        response.status_code = status.HTTP_200_OK
        return {"created": False}
    return {"created": True, "application_id": str(application.id)}


@router.patch("/{application_id}", response_model=ApplicationResponse)
async def update_application(
    application_id: str,
    body: ApplicationUpdate,
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db_for_current_user)],
):
    repo = ApplicationRepository(db)
    application = await repo.update(
        user.user_id,
        _parse_application_id(application_id),
        body.model_dump(exclude_unset=True),
    )
    if application is None:
        raise HTTPException(status_code=404, detail="Application not found")
    return ApplicationResponse.model_validate(application)


@router.delete("/{application_id}")
async def delete_application(
    application_id: str,
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db_for_current_user)],
):
    repo = ApplicationRepository(db)
    deleted = await repo.delete(
        user.user_id,
        _parse_application_id(application_id),
    )
    if not deleted:
        raise HTTPException(status_code=404, detail="Application not found")
    return {"ok": True}
