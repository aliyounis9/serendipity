import threading
import uuid
from collections.abc import Iterator

import httpx
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, func, insert, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.main import app
from app.models import Plan, PlanParticipant
from tests.test_auth import USER_ID, supabase  # noqa: F401
from tests.test_plans import add_plan_directly, add_profile, bearer, in_days, valid_plan

ORGANIZER = USER_ID
PERSON_2 = uuid.UUID("7f3a1c2e-0000-4000-8000-000000000002")
PERSON_3 = uuid.UUID("7f3a1c2e-0000-4000-8000-000000000003")
NO_PROFILE = uuid.UUID("7f3a1c2e-0000-4000-8000-000000000004")


@pytest.fixture
def people(client: TestClient, supabase: None, db_session: Session) -> None:
    add_profile(db_session, ORGANIZER, "Person 1")
    add_profile(db_session, PERSON_2, "Person 2")
    add_profile(db_session, PERSON_3, "Person 3")


def create_plan(client: TestClient, size: int = 4) -> uuid.UUID:
    # Created through the API, so the organizer is also the first participant.
    response = client.post("/plans", json=valid_plan(max_participants=size), headers=bearer(ORGANIZER))
    assert response.status_code == 201
    return uuid.UUID(response.json()["id"])


def join(client: TestClient, plan_id: uuid.UUID, user_id: uuid.UUID) -> httpx.Response:
    return client.put(f"/plans/{plan_id}/participants/me", headers=bearer(user_id))


def leave(client: TestClient, plan_id: uuid.UUID, user_id: uuid.UUID) -> httpx.Response:
    return client.delete(f"/plans/{plan_id}/participants/me", headers=bearer(user_id))


def names(response: httpx.Response) -> list[str]:
    return [person["display_name"] for person in response.json()["participants"]]


def count_participants(db: Session, plan_id: uuid.UUID) -> int:
    return db.scalar(
        select(func.count()).select_from(PlanParticipant).where(PlanParticipant.plan_id == plan_id)
    )


# --- Joining ---


def test_joining_adds_you_after_the_organizer(client: TestClient, people: None):
    plan_id = create_plan(client)

    response = join(client, plan_id, PERSON_2)

    assert response.status_code == 200
    assert response.json()["participants"] == [
        {"id": str(ORGANIZER), "display_name": "Person 1", "languages": []},
        {"id": str(PERSON_2), "display_name": "Person 2", "languages": []},
    ]


def test_anyone_can_see_who_is_going_but_only_their_names(client: TestClient, people: None):
    plan_id = create_plan(client)
    join(client, plan_id, PERSON_2)

    listed = client.get("/plans", headers=bearer(PERSON_3)).json()[0]
    single = client.get(f"/plans/{plan_id}", headers=bearer(PERSON_3)).json()

    for plan in (listed, single):
        assert [person["display_name"] for person in plan["participants"]] == ["Person 1", "Person 2"]
        assert all(set(person) == {"id", "display_name", "languages"} for person in plan["participants"])


def test_joining_needs_a_token(client: TestClient, people: None, db_session: Session):
    plan_id = create_plan(client)

    response = client.put(f"/plans/{plan_id}/participants/me")

    assert response.status_code == 401
    assert count_participants(db_session, plan_id) == 1


def test_joining_needs_a_profile(client: TestClient, people: None, db_session: Session):
    plan_id = create_plan(client)

    response = join(client, plan_id, NO_PROFILE)

    assert response.status_code == 403
    assert count_participants(db_session, plan_id) == 1


def test_joining_a_missing_plan_returns_404(client: TestClient, people: None):
    assert join(client, uuid.uuid4(), PERSON_2).status_code == 404


def test_cant_join_a_plan_that_already_started(client: TestClient, people: None, db_session: Session):
    plan_id = add_plan_directly(db_session, "started an hour ago", in_days(-1 / 24))

    response = join(client, plan_id, PERSON_2)

    assert response.status_code == 409
    assert response.json()["detail"] == "This plan has already started"
    assert count_participants(db_session, plan_id) == 1


def test_cant_join_a_full_plan(client: TestClient, people: None, db_session: Session):
    plan_id = create_plan(client, size=2)
    assert join(client, plan_id, PERSON_2).status_code == 200

    response = join(client, plan_id, PERSON_3)

    assert response.status_code == 409
    assert response.json()["detail"] == "This plan is full"
    assert count_participants(db_session, plan_id) == 2


def test_joining_twice_changes_nothing_even_when_full(client: TestClient, people: None):
    plan_id = create_plan(client, size=2)
    join(client, plan_id, PERSON_2)

    response = join(client, plan_id, PERSON_2)

    assert response.status_code == 200
    assert names(response) == ["Person 1", "Person 2"]


def test_people_in_a_plan_show_their_languages(client: TestClient, people: None):
    plan_id = create_plan(client)
    client.put("/me", headers=bearer(PERSON_2), json={"display_name": "Person 2", "languages": ["es", "en"]})
    join(client, plan_id, PERSON_2)

    single = client.get(f"/plans/{plan_id}", headers=bearer(PERSON_3)).json()

    assert [person["languages"] for person in single["participants"]] == [[], ["es", "en"]]


# --- Leaving ---


def test_leaving_removes_you(client: TestClient, people: None):
    plan_id = create_plan(client)
    join(client, plan_id, PERSON_2)

    response = leave(client, plan_id, PERSON_2)

    assert response.status_code == 200
    assert names(response) == ["Person 1"]


def test_leaving_frees_your_spot(client: TestClient, people: None):
    plan_id = create_plan(client, size=2)
    join(client, plan_id, PERSON_2)
    leave(client, plan_id, PERSON_2)

    assert join(client, plan_id, PERSON_3).status_code == 200


def test_leaving_a_plan_you_are_not_in_changes_nothing(client: TestClient, people: None):
    plan_id = create_plan(client)

    response = leave(client, plan_id, PERSON_2)

    assert response.status_code == 200
    assert names(response) == ["Person 1"]


def test_you_can_only_leave_as_yourself(client: TestClient, people: None):
    # There's no user ID in the URL to change: the token decides who leaves.
    plan_id = create_plan(client)
    join(client, plan_id, PERSON_2)

    leave(client, plan_id, PERSON_3)

    assert names(client.get(f"/plans/{plan_id}", headers=bearer(PERSON_2))) == ["Person 1", "Person 2"]


def test_cant_leave_a_plan_that_already_started(client: TestClient, people: None, db_session: Session):
    plan_id = add_plan_directly(db_session, "started an hour ago", in_days(-1 / 24))
    db_session.execute(insert(PlanParticipant).values(plan_id=plan_id, profile_id=PERSON_2))
    db_session.commit()

    response = leave(client, plan_id, PERSON_2)

    assert response.status_code == 409
    assert response.json()["detail"] == "This plan has already started"
    assert count_participants(db_session, plan_id) == 2


def test_organizers_cant_leave_their_own_plan(client: TestClient, people: None, db_session: Session):
    plan_id = create_plan(client)

    response = leave(client, plan_id, ORGANIZER)

    assert response.status_code == 409
    assert response.json()["detail"] == "Organizers can't leave their own plan"
    assert count_participants(db_session, plan_id) == 1


def test_leaving_needs_a_token(client: TestClient, people: None):
    plan_id = create_plan(client)

    assert client.delete(f"/plans/{plan_id}/participants/me").status_code == 401


def test_leaving_a_missing_plan_returns_404(client: TestClient, people: None):
    assert leave(client, uuid.uuid4(), PERSON_2).status_code == 404


# --- Cancelling ---


def cancel(client: TestClient, plan_id: uuid.UUID, user_id: uuid.UUID) -> httpx.Response:
    return client.delete(f"/plans/{plan_id}", headers=bearer(user_id))


def test_organizer_can_cancel_a_plan_and_everyones_joins_go_with_it(
    client: TestClient, people: None, db_session: Session
):
    plan_id = create_plan(client)
    join(client, plan_id, PERSON_2)

    response = cancel(client, plan_id, ORGANIZER)

    assert response.status_code == 204
    assert response.content == b""
    assert client.get(f"/plans/{plan_id}", headers=bearer(PERSON_2)).status_code == 404
    assert client.get("/plans", headers=bearer(PERSON_2)).json() == []
    assert count_participants(db_session, plan_id) == 0


def test_only_the_organizer_can_cancel(client: TestClient, people: None, db_session: Session):
    plan_id = create_plan(client)
    join(client, plan_id, PERSON_2)

    response = cancel(client, plan_id, PERSON_2)

    assert response.status_code == 403
    assert response.json()["detail"] == "Only the organizer can cancel this plan"
    assert count_participants(db_session, plan_id) == 2


def test_cant_cancel_a_plan_that_already_started(client: TestClient, people: None, db_session: Session):
    plan_id = add_plan_directly(db_session, "started an hour ago", in_days(-1 / 24))

    response = cancel(client, plan_id, ORGANIZER)

    assert response.status_code == 409
    assert response.json()["detail"] == "This plan has already started"
    assert count_participants(db_session, plan_id) == 1


def test_cancelling_needs_a_token(client: TestClient, people: None):
    plan_id = create_plan(client)

    assert client.delete(f"/plans/{plan_id}").status_code == 401


def test_cancelling_a_missing_plan_returns_404(client: TestClient, people: None):
    assert cancel(client, uuid.uuid4(), ORGANIZER).status_code == 404


# --- Two people, one spot ---


@pytest.fixture
def own_connections(client: TestClient, engine: Engine) -> None:
    # Like in production, each request gets its own database connection,
    # so one request's lock can make another wait.
    def own_session() -> Iterator[Session]:
        with Session(engine) as session:
            yield session

    app.dependency_overrides[get_db] = own_session


def test_two_people_cant_take_the_last_spot_at_once(
    client: TestClient, people: None, own_connections: None, engine: Engine, db_session: Session
):
    plan_id = create_plan(client, size=2)

    with Session(engine) as first_request:
        # The first join is halfway through: it holds the lock and has taken
        # the last spot, but hasn't committed yet.
        first_request.execute(select(Plan).where(Plan.id == plan_id).with_for_update())
        first_request.execute(insert(PlanParticipant).values(plan_id=plan_id, profile_id=PERSON_2))

        second_result = {}
        second_request = threading.Thread(
            target=lambda: second_result.update(response=join(client, plan_id, PERSON_3))
        )
        second_request.start()
        second_request.join(timeout=1)
        assert second_request.is_alive(), "the second join should wait for the first to finish"

        first_request.commit()

    second_request.join(timeout=5)
    assert second_result["response"].status_code == 409
    assert second_result["response"].json()["detail"] == "This plan is full"
    assert count_participants(db_session, plan_id) == 2


def test_cors_allows_the_app_to_leave_plans(client: TestClient):
    response = client.options(
        f"/plans/{uuid.uuid4()}/participants/me",
        headers={
            "Origin": "http://localhost:8081",
            "Access-Control-Request-Method": "DELETE",
            "Access-Control-Request-Headers": "authorization",
        },
    )

    assert response.status_code == 200


def test_cors_allows_the_app_to_cancel_plans(client: TestClient):
    response = client.options(
        f"/plans/{uuid.uuid4()}",
        headers={
            "Origin": "http://localhost:8081",
            "Access-Control-Request-Method": "DELETE",
            "Access-Control-Request-Headers": "authorization",
        },
    )

    assert response.status_code == 200
