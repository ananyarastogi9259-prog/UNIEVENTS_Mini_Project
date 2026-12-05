"""Common row serialization and organizer club permission checks."""
from __future__ import annotations
from collections import defaultdict
from collections.abc import Sequence
from uuid import UUID
from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.models.entities import Category, Club, ClubMember, ClubStatus, Event, EventTag, MembershipStatus

def require_club_access(db: Session, user_id: UUID, club_id: UUID) -> Club:
    club = db.scalar(select(Club).where(Club.id == club_id))
    membership = db.scalar(select(ClubMember).where(ClubMember.club_id == club_id, ClubMember.user_id == user_id, ClubMember.status == MembershipStatus.APPROVED))
    if club is None or club.status != ClubStatus.APPROVED or membership is None:
        raise HTTPException(status_code=403, detail="Approved membership in this approved club is required")
    return club

def events_data_bulk(db: Session, events: Sequence[Event]) -> list[dict]:
    """Serialize a batch of Event rows using 3 bulk queries instead of N+1 lookups."""
    if not events:
        return []
    category_ids = {e.category_id for e in events if e.category_id is not None}
    club_ids = {e.club_id for e in events if e.club_id is not None}
    event_ids = [e.id for e in events]

    categories = {
        c.id: c for c in db.scalars(select(Category).where(Category.id.in_(category_ids))).all()
    } if category_ids else {}
    clubs = {
        c.id: c for c in db.scalars(select(Club).where(Club.id.in_(club_ids))).all()
    } if club_ids else {}
    tags_by_event: dict[UUID, list[str]] = defaultdict(list)
    for event_id, tag in db.execute(
        select(EventTag.event_id, EventTag.tag).where(EventTag.event_id.in_(event_ids)).order_by(EventTag.tag)
    ).all():
        tags_by_event[event_id].append(tag)

    result = []
    for event in events:
        category = categories.get(event.category_id)
        club = clubs.get(event.club_id)
        result.append({
            "id": str(event.id), "title": event.title, "description": event.description,
            "category": {"id": str(category.id), "name": category.name} if category else None,
            "category_id": str(event.category_id),
            "club": {"id": str(club.id), "name": club.name} if club else None,
            "club_id": str(event.club_id), "created_by": str(event.created_by),
            "event_type": event.event_type.value, "venue": event.venue, "meeting_url": event.meeting_url,
            "start_at": event.start_at.isoformat(), "end_at": event.end_at.isoformat(),
            "registration_deadline": event.registration_deadline.isoformat(), "capacity": event.capacity,
            "eligibility": event.eligibility, "poster_url": event.poster_url,
            "registration_fee": str(event.registration_fee), "status": event.status.value,
            "rejection_reason": event.rejection_reason, "tags": tags_by_event[event.id],
            "created_at": event.created_at.isoformat() if event.created_at else None,
            "updated_at": event.updated_at.isoformat() if event.updated_at else None,
        })
    return result

def event_data(db: Session, event: Event) -> dict:
    return events_data_bulk(db, [event])[0]
