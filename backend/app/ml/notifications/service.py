"""Idempotent preference-aware in-app confirmation, reminder and recommendation jobs."""
from __future__ import annotations
from datetime import datetime, timedelta, timezone
from uuid import uuid4
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.models.entities import (AppRole, Event, EventStatus, Favourite, Notification, NotificationPreference, NotificationType, Registration, RegistrationStatus, StudentProfile, User)
from app.ml.recommendations.service import recommend_events

def create_registration_confirmation(db: Session, registration: Registration, event: Event, user_id) -> None:
    prefs=db.get(NotificationPreference,user_id)
    if prefs is None or not prefs.registration_confirmations: return
    db.add(Notification(id=uuid4(),user_id=user_id,event_id=event.id,type=NotificationType.REGISTRATION_CONFIRMATION,title="Registration confirmed",body=f"Your registration for {event.title} is confirmed.",sent_at=datetime.now(timezone.utc)))

def _already_notified(db:Session,user_id,event_id,kind:NotificationType)->bool:
    return db.scalar(select(Notification.id).where(Notification.user_id==user_id,Notification.event_id==event_id,Notification.type==kind)) is not None

def queue_due_reminders(db: Session, now: datetime | None = None) -> int:
    """Run periodically from a scheduler. In-app notifications are persisted once per event/type."""
    now=now or datetime.now(timezone.utc); horizon=now+timedelta(hours=24); made=0
    upcoming=db.scalars(select(Registration).join(Event,Event.id==Registration.event_id).where(Registration.status==RegistrationStatus.REGISTERED,Event.status==EventStatus.APPROVED,Event.start_at>now,Event.start_at<=horizon)).all()
    for reg in upcoming:
        event=db.get(Event,reg.event_id); pref=db.get(NotificationPreference,reg.student_id)
        if pref and pref.event_reminders and not _already_notified(db,reg.student_id,event.id,NotificationType.EVENT_REMINDER):
            db.add(Notification(id=uuid4(),user_id=reg.student_id,event_id=event.id,type=NotificationType.EVENT_REMINDER,title="Event reminder",body=f"{event.title} starts within 24 hours.",sent_at=now)); made+=1
    due_events=db.scalars(select(Event).where(Event.status==EventStatus.APPROVED,Event.registration_deadline>now,Event.registration_deadline<=horizon)).all()
    for event in due_events:
        favourites=db.scalars(select(Favourite.student_id).where(Favourite.event_id==event.id)).all()
        for user_id in favourites:
            registered=db.scalar(select(Registration.id).where(Registration.event_id==event.id,Registration.student_id==user_id,Registration.status==RegistrationStatus.REGISTERED))
            pref=db.get(NotificationPreference,user_id)
            if registered or not pref or not pref.deadline_reminders or _already_notified(db,user_id,event.id,NotificationType.DEADLINE_REMINDER): continue
            db.add(Notification(id=uuid4(),user_id=user_id,event_id=event.id,type=NotificationType.DEADLINE_REMINDER,title="Registration deadline soon",body=f"Registration for {event.title} closes within 24 hours.",sent_at=now)); made+=1
    candidates=db.scalars(select(Event).where(Event.status==EventStatus.APPROVED,Event.start_at>now)).all()
    for user in db.scalars(select(User).where(User.role==AppRole.STUDENT,User.is_active.is_(True))).all():
        pref=db.get(NotificationPreference,user.id); profile=db.get(StudentProfile,user.id)
        if not pref or not pref.personalized or not profile or not profile.interests: continue
        taken=set(db.scalars(select(Registration.event_id).where(Registration.student_id==user.id,Registration.status.in_([RegistrationStatus.REGISTERED,RegistrationStatus.WAITLISTED]))).all())
        docs=[{"id":str(e.id),"event_id":str(e.id),"search_text":f"{e.title} {e.description} {e.eligibility}","start_at":e.start_at.isoformat()} for e in candidates if e.id not in taken]
        selected=recommend_events(docs,profile.interests,[],limit=1)
        if not selected or selected[0].get("reason")!="Matches your interests": continue
        event_id=__import__("uuid").UUID(selected[0]["event_id"])
        if _already_notified(db,user.id,event_id,NotificationType.PERSONALIZED): continue
        event=db.get(Event,event_id)
        db.add(Notification(id=uuid4(),user_id=user.id,event_id=event_id,type=NotificationType.PERSONALIZED,title="Event picked for you",body=f"{event.title} matches your interests.",sent_at=now)); made+=1
    db.commit(); return made
