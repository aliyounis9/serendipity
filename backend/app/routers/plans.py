import uuid
from collections.abc import Sequence
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.auth import CurrentUserDep
from app.database import get_db
from app.models import Plan, Profile
from app.schemas import PlanCreate, PlanRead

router = APIRouter(prefix="/plans", tags=["plans"])

MAX_RESULTS = 50

DbSession = Annotated[Session, Depends(get_db)]


@router.post("", response_model=PlanRead, status_code=status.HTTP_201_CREATED)
def create_plan(plan_in: PlanCreate, user: CurrentUserDep, db: DbSession) -> Plan:
    # Logged in (checked by CurrentUserDep), but others need to see who's
    # organizing, so a profile is required too.
    if db.get(Profile, user.id) is None:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Set up your profile before creating a plan")

    plan = Plan(**plan_in.model_dump(), organizer_id=user.id)
    db.add(plan)
    db.commit()
    db.refresh(plan)  # load created_at, which PostgreSQL generated
    return plan


@router.get("", response_model=list[PlanRead])
def list_upcoming_plans(db: DbSession) -> Sequence[Plan]:
    statement = (
        select(Plan)
        .options(joinedload(Plan.organizer))  # one query, not one per plan
        .where(Plan.starts_at > func.now())  # the database's clock
        .order_by(Plan.starts_at)
        .limit(MAX_RESULTS)
    )
    return db.scalars(statement).all()


@router.get("/{plan_id}", response_model=PlanRead)
def get_plan(plan_id: uuid.UUID, db: DbSession) -> Plan:
    plan = db.get(Plan, plan_id, options=[joinedload(Plan.organizer)])
    if plan is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Plan not found")
    return plan
