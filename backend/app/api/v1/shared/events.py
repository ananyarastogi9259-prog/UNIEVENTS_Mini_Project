"""Public approved-event discovery routes."""
from datetime import datetime, timezone
from uuid import UUID, uuid4
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session
from app.core.responses import page_info, success
from app.core.security import get_optional_current_user
from app.db import get_db
from app.models.entities import ActivityType, AppRole, Category, Event, EventStatus, EventType, StudentActivity, User
from app.services.shared.common import event_data, events_data_bulk
from app.services.shared.common import require_club_access
router=APIRouter(tags=["events"])

@router.get("/categories")
def categories(db:Session=Depends(get_db)):
    rows=db.scalars(select(Category).where(Category.is_active.is_(True)).order_by(Category.name)).all()
    return success({"items":[{"id":str(c.id),"name":c.name,"slug":c.slug,"description":c.description} for c in rows]},"Event categories")

@router.get("/events")
def list_events(q: str|None=None, category_id: UUID|None=None, event_type: EventType|None=None,
               start_from: datetime|None=None, start_to: datetime|None=None, page: int=Query(1,ge=1),
               page_size: int=Query(20,ge=1,le=100), db: Session=Depends(get_db)):
    query=select(Event).where(Event.status==EventStatus.APPROVED,Event.start_at>=datetime.now(timezone.utc))
    if category_id: query=query.where(Event.category_id==category_id)
    if event_type: query=query.where(Event.event_type==event_type)
    if start_from: query=query.where(Event.start_at>=start_from)
    if start_to: query=query.where(Event.start_at<=start_to)
    if q: query=query.where(Event.title.ilike(f"%{q}%")|Event.description.ilike(f"%{q}%"))
    total=db.scalar(select(func.count()).select_from(query.subquery())) or 0
    rows=db.scalars(query.order_by(Event.start_at).offset((page-1)*page_size).limit(page_size)).all()
    return success({"items":events_data_bulk(db,rows),"pagination":page_info(page,page_size,total)},"Events")

@router.get("/events/{event_id}")
def get_event(event_id: UUID, db: Session=Depends(get_db), user: User|None=Depends(get_optional_current_user)):
    event=db.get(Event,event_id)
    if not event: raise HTTPException(404,"Event not found")
    if event.status!=EventStatus.APPROVED and not (user and user.role==AppRole.ADMIN):
        raise HTTPException(404,"Event not found")
    if event.status!=EventStatus.APPROVED and user and user.role==AppRole.ORGANIZER:
        require_club_access(db,user.id,event.club_id)
    if user and user.role==AppRole.STUDENT and event.status==EventStatus.APPROVED:
        db.add(StudentActivity(id=uuid4(),student_id=user.id,event_id=event.id,activity=ActivityType.EVENT_VIEW))
        db.commit()
    return success(event_data(db,event),"Event")

