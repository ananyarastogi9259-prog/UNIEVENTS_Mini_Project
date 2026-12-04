"""Small student participation rules shared by route handlers."""
from __future__ import annotations
import re
from fastapi import HTTPException
from datetime import datetime, timezone
import logging
from app.db import get_system_session
from app.models.entities import Event, Notification, NotificationPreference, NotificationType, RegistrationStatus, StudentProfile

def check_academic_eligibility(requirement: str, profile: StudentProfile | None) -> None:
    """Enforce the supported human-readable `Year N` requirement form."""
    match=re.search(r"(?:year|year level)\s*[:=]?\s*(\d+)",requirement,re.I)
    if match and (profile is None or profile.academic_year!=int(match.group(1))):
        raise HTTPException(status_code=403,detail="This event is not available for your academic year")

def registration_state(registered_count: int, capacity: int) -> RegistrationStatus:
    return RegistrationStatus.REGISTERED if registered_count<capacity else RegistrationStatus.WAITLISTED

def notify_waitlist_promotion(user_id,event_id)->None:
    """Persist the post-commit notice using a trusted internal DB session."""
    try:
        with get_system_session() as db:
            preference=db.get(NotificationPreference,user_id)
            event=db.get(Event,event_id)
            if not event or (preference and not preference.waitlist_updates): return
            db.add(Notification(user_id=user_id,event_id=event_id,type=NotificationType.WAITLIST_UPDATE,
                title="Waitlist update",body=f"A place is available and your registration for {event.title} is confirmed.",sent_at=datetime.now(timezone.utc)))
            db.commit()
    except Exception:
        logging.getLogger(__name__).exception("Could not persist waitlist promotion notification")
