import uuid

from sqlalchemy import CheckConstraint, Column, DateTime, ForeignKey, Text, func
from sqlalchemy.dialects.postgresql import UUID

from database import Base
from shared.constants import (
    APPLICATION_NOTES_MAX_LENGTH,
    APPLICATION_STATUSES,
    DEFAULT_APPLICATION_STATUS,
)


class Application(Base):
    __tablename__ = "applications"
    __table_args__ = (
        CheckConstraint(
            f"status IN {APPLICATION_STATUSES!r}",
            name="applications_status_check",
        ),
        CheckConstraint(
            f"notes IS NULL OR char_length(notes) <= {APPLICATION_NOTES_MAX_LENGTH}",
            name="applications_notes_length_check",
        ),
    )

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(
        UUID(as_uuid=True),
        ForeignKey("users.user_id", ondelete="CASCADE"),
        nullable=False,
    )
    job_title = Column(Text)
    company_name = Column(Text)
    status = Column(
        Text,
        nullable=False,
        default=DEFAULT_APPLICATION_STATUS,
        server_default=DEFAULT_APPLICATION_STATUS,
    )
    notes = Column(Text)
    created_at = Column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    updated_at = Column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )
