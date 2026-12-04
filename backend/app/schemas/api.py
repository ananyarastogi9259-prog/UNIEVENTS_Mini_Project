"""Pydantic request schemas. Protected values are intentionally absent."""
from __future__ import annotations
from datetime import datetime
from decimal import Decimal
from uuid import UUID
from pydantic import BaseModel, ConfigDict, Field, HttpUrl, field_validator, model_validator
from app.models.entities import AppRole, AttendanceStatus, EventType

class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)

class EventCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    description: str = Field(min_length=1, max_length=10000)
    category_id: UUID
    club_id: UUID
    event_type: EventType
    venue: str | None = Field(default=None, max_length=300)
    meeting_url: HttpUrl | None = None
    start_at: datetime
    end_at: datetime
    registration_deadline: datetime
    capacity: int = Field(gt=0, le=100000)
    eligibility: str = Field(default="All students", max_length=1000)
    poster_url: HttpUrl | None = None
    registration_fee: Decimal = Field(default=Decimal("0"), ge=0, max_digits=10, decimal_places=2)
    tags: list[str] = Field(default_factory=list, max_length=30)
    submit: bool = False

    @model_validator(mode="after")
    def validate_event(self):
        if any(value.tzinfo is None or value.utcoffset() is None for value in (self.start_at,self.end_at,self.registration_deadline)):
            raise ValueError("Event timestamps must include a timezone")
        if self.end_at <= self.start_at or self.registration_deadline > self.start_at:
            raise ValueError("Event times or registration deadline are invalid")
        if self.event_type in (EventType.IN_PERSON, EventType.HYBRID) and not self.venue:
            raise ValueError("Venue is required for in-person and hybrid events")
        if self.event_type in (EventType.ONLINE, EventType.HYBRID) and not self.meeting_url:
            raise ValueError("Meeting URL is required for online and hybrid events")
        return self

class EventUpdate(BaseModel):
    submit: bool = False
    title: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = Field(default=None, min_length=1, max_length=10000)
    category_id: UUID | None = None
    event_type: EventType | None = None
    venue: str | None = Field(default=None, max_length=300)
    meeting_url: HttpUrl | None = None
    start_at: datetime | None = None
    end_at: datetime | None = None
    registration_deadline: datetime | None = None
    capacity: int | None = Field(default=None, gt=0, le=100000)
    eligibility: str | None = Field(default=None, max_length=1000)
    poster_url: HttpUrl | None = None
    registration_fee: Decimal | None = Field(default=None, ge=0, max_digits=10, decimal_places=2)
    tags: list[str] | None = Field(default=None, max_length=30)

    @model_validator(mode="after")
    def validate_supplied_timestamps(self):
        for value in (self.start_at,self.end_at,self.registration_deadline):
            if value is not None and (value.tzinfo is None or value.utcoffset() is None):
                raise ValueError("Event timestamps must include a timezone")
        return self

class SearchRequest(BaseModel):
    query: str = Field(min_length=1, max_length=300)
    page: int = Field(default=1, ge=1)
    page_size: int = Field(default=20, ge=1, le=100)

class ProfileUpdate(BaseModel):
    full_name: str = Field(min_length=1, max_length=160)
    major: str | None = Field(default=None, max_length=160)
    academic_year: int | None = Field(default=None, ge=1, le=10)
    interests: list[str] = Field(default_factory=list, max_length=50)
    skills: list[str] = Field(default_factory=list, max_length=100)

class PreferencesUpdate(BaseModel):
    registration_confirmations: bool = True
    event_reminders: bool = True
    deadline_reminders: bool = True
    waitlist_updates: bool = True
    personalized: bool = True

class NotificationRead(BaseModel):
    read: bool = True

class AttendanceMark(BaseModel):
    registration_id: UUID
    status: AttendanceStatus

class FeedbackCreate(BaseModel):
    rating: int = Field(ge=1, le=5)
    comment: str | None = Field(default=None, max_length=4000)

class EventReview(BaseModel):
    reason: str | None = Field(default=None, max_length=2000)

class UserStatusUpdate(BaseModel):
    is_active: bool

class ClubVerify(BaseModel):
    approved: bool
    reason: str | None = Field(default=None, max_length=2000)

class ClubCreate(BaseModel):
    name: str = Field(min_length=2, max_length=160)
    slug: str = Field(min_length=2, max_length=160, pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
    description: str = Field(default="", max_length=5000)
    category_id: UUID | None = None
    logo_url: HttpUrl | None = None

class CategoryCreate(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    slug: str = Field(min_length=2, max_length=120, pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
    description: str = Field(default="", max_length=1000)

class CategoryUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=100)
    slug: str | None = Field(default=None, min_length=2, max_length=120, pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
    description: str | None = Field(default=None, max_length=1000)
    is_active: bool | None = None

class UserRoleUpdate(BaseModel):
    role: AppRole

