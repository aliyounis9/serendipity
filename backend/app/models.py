import uuid
from datetime import datetime

from sqlalchemy import ARRAY, CheckConstraint, DateTime, ForeignKey, String, Text, func
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


class Base(DeclarativeBase):
    pass


class Plan(Base):
    __tablename__ = "plans"
    __table_args__ = (
        # Also checked by the API; this covers writes that bypass it.
        CheckConstraint("max_participants BETWEEN 2 AND 5", name="max_participants_range"),
    )

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    title: Mapped[str] = mapped_column(String(120))
    description: Mapped[str | None] = mapped_column(Text)
    location: Mapped[str] = mapped_column(String(200))
    starts_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
    # Includes the organizer.
    max_participants: Mapped[int]
    # Who created the plan. Set from the verified token.
    organizer_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("profiles.id"), index=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )

    organizer: Mapped["Profile"] = relationship()
    # Linked through plan_participants, in the order people joined.
    participants: Mapped[list["Profile"]] = relationship(
        secondary="plan_participants", order_by="PlanParticipant.joined_at"
    )


class PlanParticipant(Base):
    __tablename__ = "plan_participants"

    # Together the primary key, so nobody can be in the same plan twice.
    plan_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("plans.id"), primary_key=True)
    profile_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("profiles.id"), primary_key=True)
    joined_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )


class Profile(Base):
    __tablename__ = "profiles"

    # The user's Supabase ID (the token's "sub")
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True)
    display_name: Mapped[str] = mapped_column(String(50))
    bio: Mapped[str | None] = mapped_column(String(200))
    # Language codes, e.g. ["en", "ar"]. Shown to people in the same plans.
    languages: Mapped[list[str]] = mapped_column(ARRAY(String(3)), server_default="{}")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
