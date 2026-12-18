import uuid
from datetime import UTC, datetime, time
from typing import Annotated, Literal
from zoneinfo import ZoneInfo

from pydantic import (
    AwareDatetime,
    BaseModel,
    ConfigDict,
    Field,
    StringConstraints,
    field_validator,
)

# All plans are in San Francisco, so their allowed hours are SF local time.
# Mirrored in src/plans/form.ts.
PLAN_TIME_ZONE = ZoneInfo("America/Los_Angeles")
EARLIEST_START = time(9, 0)
LATEST_START = time(19, 0)

Title = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)
]
Location = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)
]
Description = Annotated[str, StringConstraints(strip_whitespace=True, max_length=1000)]
DisplayName = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=50)
]
Bio = Annotated[str, StringConstraints(strip_whitespace=True, max_length=200)]
# ISO 639 codes. The app shows their names (mirrored in src/profiles/languages.ts).
LanguageCode = Literal[
    "ar", "bn", "de", "en", "es", "fa", "fr", "hi", "it", "ja",
    "ko", "pa", "pt", "ru", "tl", "tr", "ur", "vi", "yue", "zh",
]
MAX_LANGUAGES = 5


class PlanCreate(BaseModel):
    """What a client may send to create a plan."""

    # Reject server-controlled fields (id, created_at) instead of ignoring them.
    model_config = ConfigDict(extra="forbid")

    title: Title
    description: Description | None = None
    location: Location
    starts_at: AwareDatetime
    # Includes the organizer.
    max_participants: int = Field(ge=2, le=5)

    @field_validator("starts_at")
    @classmethod
    def must_be_in_the_future(cls, value: datetime) -> datetime:
        if value <= datetime.now(UTC):
            raise ValueError("must be in the future")
        return value

    @field_validator("starts_at")
    @classmethod
    def must_be_during_the_day(cls, value: datetime) -> datetime:
        local_time = value.astimezone(PLAN_TIME_ZONE).time()
        if not EARLIEST_START <= local_time <= LATEST_START:
            raise ValueError("must be between 9:00 and 19:00 San Francisco time")
        return value


class PersonRead(BaseModel):
    """What other users see about someone in a plan: no email."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    display_name: str
    languages: list[str]


class PlanRead(BaseModel):
    """What the API returns."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    title: str
    description: str | None
    location: str
    starts_at: datetime
    max_participants: int
    organizer: PersonRead
    # Includes the organizer, in the order people joined.
    participants: list[PersonRead]
    created_at: datetime


class ProfileUpdate(BaseModel):
    """What a user may send to set their own profile (PUT /me)."""

    # The id comes from the token, and the email stays in Supabase, so both
    # are rejected here.
    model_config = ConfigDict(extra="forbid")

    display_name: DisplayName
    bio: Bio | None = None
    languages: list[LanguageCode] = Field(default_factory=list, max_length=MAX_LANGUAGES)

    @field_validator("languages")
    @classmethod
    def drop_repeated_languages(cls, value: list[str]) -> list[str]:
        return list(dict.fromkeys(value))

    @field_validator("bio")
    @classmethod
    def blank_bio_is_none(cls, value: str | None) -> str | None:
        return value or None


class MeRead(BaseModel):
    """The logged-in user's own profile."""

    id: uuid.UUID
    email: str | None  # from the token, not stored in our database
    display_name: str
    bio: str | None
    languages: list[str]
