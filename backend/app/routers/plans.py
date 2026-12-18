import uuid
from collections.abc import Sequence
from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload, selectinload

from app.auth import CurrentUserDep, get_current_user
from app.database import get_db
from app.models import Plan, Profile
from app.schemas import PlanCreate, PlanRead

router = APIRouter(prefix="/plans", tags=["plans"])

MAX_RESULTS = 50

DbSession = Annotated[Session, Depends(get_db)]

# Plans show people's names and where they'll meet, so only signed-in users
# can see them. No profile needed just to look.
SIGNED_IN = [Depends(get_current_user)]

# Load names with the plans: a few queries in total, not a few per plan.
WITH_PEOPLE = [joinedload(Plan.organizer), selectinload(Plan.participants)]


@router.post("", response_model=PlanRead, status_code=status.HTTP_201_CREATED)
def create_plan(plan_in: PlanCreate, user: CurrentUserDep, db: DbSession) -> Plan:
    # Logged in (checked by CurrentUserDep), but others need to see who's
    # organizing, so a profile is required too.
    profile = db.get(Profile, user.id)
    if profile is None:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Set up your profile before creating a plan")

    # The organizer takes the first spot, so max_participants counts them.
    plan = Plan(**plan_in.model_dump(), organizer=profile, participants=[profile])
    db.add(plan)
    db.commit()
    db.refresh(plan)  # load created_at, which PostgreSQL generated
    return plan


@router.get("", response_model=list[PlanRead], dependencies=SIGNED_IN)
def list_upcoming_plans(db: DbSession) -> Sequence[Plan]:
    statement = (
        select(Plan)
        .options(*WITH_PEOPLE)
        .where(Plan.starts_at > func.now())  # the database's clock
        .order_by(Plan.starts_at)
        .limit(MAX_RESULTS)
    )
    return db.scalars(statement).all()


@router.get("/{plan_id}", response_model=PlanRead, dependencies=SIGNED_IN)
def get_plan(plan_id: uuid.UUID, db: DbSession) -> Plan:
    plan = db.get(Plan, plan_id, options=WITH_PEOPLE)
    if plan is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Plan not found")
    return plan


@router.delete("/{plan_id}", status_code=status.HTTP_204_NO_CONTENT)
def cancel_plan(plan_id: uuid.UUID, user: CurrentUserDep, db: DbSession) -> None:
    # Locked like when joining, so nobody can join while the plan is being removed.
    plan = db.scalar(select(Plan).where(Plan.id == plan_id).with_for_update())
    if plan is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Plan not found")
    if plan.organizer_id != user.id:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Only the organizer can cancel this plan")
    if plan.starts_at <= datetime.now(UTC):
        raise HTTPException(status.HTTP_409_CONFLICT, "This plan has already started")
    # Also removes everyone's joins (the plan_participants rows).
    db.delete(plan)
    db.commit()


@router.put("/{plan_id}/participants/me", response_model=PlanRead)
def join_plan(plan_id: uuid.UUID, user: CurrentUserDep, db: DbSession) -> Plan:
    profile = db.get(Profile, user.id)
    if profile is None:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Set up your profile before joining a plan")

    # Locks the plan's row until we commit. Someone else joining the same plan
    # waits here, then counts again, so two people can't both take the last spot.
    plan = db.scalar(select(Plan).where(Plan.id == plan_id).with_for_update())
    if plan is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Plan not found")

    if profile not in plan.participants:
        if plan.starts_at <= datetime.now(UTC):
            raise HTTPException(status.HTTP_409_CONFLICT, "This plan has already started")
        if len(plan.participants) >= plan.max_participants:
            raise HTTPException(status.HTTP_409_CONFLICT, "This plan is full")
        plan.participants.append(profile)
    db.commit()
    return plan


@router.delete("/{plan_id}/participants/me", response_model=PlanRead)
def leave_plan(plan_id: uuid.UUID, user: CurrentUserDep, db: DbSession) -> Plan:
    plan = db.get(Plan, plan_id)
    if plan is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Plan not found")
    if plan.organizer_id == user.id:
        raise HTTPException(status.HTTP_409_CONFLICT, "Organizers can't leave their own plan")

    profile = db.get(Profile, user.id)
    if profile in plan.participants:
        # Keeps the record of who was in a plan once it has happened.
        if plan.starts_at <= datetime.now(UTC):
            raise HTTPException(status.HTTP_409_CONFLICT, "This plan has already started")
        plan.participants.remove(profile)
        db.commit()
    return plan
