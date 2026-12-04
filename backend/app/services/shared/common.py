"""Common row serialization and organizer club permission checks."""
from __future__ import annotations
from uuid import UUID
from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.models.entities import Club, ClubMember, ClubStatus, Event, EventTag, MembershipStatus

def require_club_access(db: Session, user_id: UUID, club_id: UUID) -> Club:
    club = db.scalar(select(Club).where(Club.id == club_id))
    membership = db.scalar(select(ClubMember).where(ClubMember.club_id == club_id, ClubMember.user_id == user_id, ClubMember.status == MembershipStatus.APPROVED))
    if club is None or club.status != ClubStatus.APPROVED or membership is None:
        raise HTTPException(status_code=403, detail="Approved membership in this approved club is required")
    return club

def event_data(db: Session, event: Event) -> dict:
    from app.models.entities import Category
    category = db.get(Category, event.category_id)
    club = db.get(Club, event.club_id)
    tags = db.scalars(select(EventTag.tag).where(EventTag.event_id == event.id).order_by(EventTag.tag)).all()
    return {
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
        "rejection_reason": event.rejection_reason, "tags": tags,
        "created_at": event.created_at.isoformat() if event.created_at else None,
        "updated_at": event.updated_at.isoformat() if event.updated_at else None,
    }
