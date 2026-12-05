"""Student discovery, participation, profile, and notification routes."""
from datetime import datetime, timezone
from uuid import UUID, uuid4
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session
from app.core.responses import page_info, success
from app.core.security import require_roles
from app.db import get_db
from app.models.entities import (ActivityType, AppRole, Attendance, AttendanceStatus, Category, Club, Event, EventStatus, EventTag, Favourite, Feedback, Notification, NotificationPreference, Registration, RegistrationStatus, StudentActivity, StudentProfile, User)
from app.schemas.api import FeedbackCreate, NotificationRead, PreferencesUpdate, ProfileUpdate, SearchRequest
from app.ml.notifications.service import create_registration_confirmation
from app.ml.recommendations.service import recommend_events
from app.ml.smart_search.service import rank_events
from app.services.shared.common import events_data_bulk
router=APIRouter(prefix="/student",tags=["student"])
student=Depends(require_roles(AppRole.STUDENT))

def _search_rows(db: Session, query: str):
    events=db.scalars(select(Event).where(Event.status==EventStatus.APPROVED,Event.start_at>=datetime.now(timezone.utc))).all()
    serialized=events_data_bulk(db,events)
    result=[]
    for payload in serialized:
        cat_name=payload["category"]["name"] if payload["category"] else ""
        club_name=payload["club"]["name"] if payload["club"] else ""
        result.append({**payload,"search_text":" ".join([payload["title"],payload["description"],cat_name,club_name,*payload["tags"]])})
    return events,result

@router.post("/search")
def smart_search(payload: SearchRequest, db: Session=Depends(get_db), user: User=student):
    _events,docs=_search_rows(db,payload.query)
    ranked=rank_events(payload.query,docs)
    total=len(ranked)
    selected=ranked[(payload.page-1)*payload.page_size:payload.page*payload.page_size]
    db.add(StudentActivity(id=uuid4(),student_id=user.id,activity=ActivityType.EVENT_SEARCH,query_text=payload.query))
    db.commit()
    return success({"items":[{k:v for k,v in item.items() if k!="search_text"} for item in selected],"pagination":page_info(payload.page,payload.page_size,total)},"Search results")

@router.get("/recommendations")
def recommendations(limit: int=Query(10,ge=1,le=50), db: Session=Depends(get_db), user: User=student):
    profile=db.get(StudentProfile,user.id)
    events,docs=_search_rows(db,"")
    favorites=db.scalars(select(Favourite.event_id).where(Favourite.student_id==user.id)).all()
    seeds=[]
    if favorites:
        for event in db.scalars(select(Event).where(Event.id.in_(favorites))).all(): seeds.extend([event.title,event.description])
    recent=db.scalars(select(StudentActivity.query_text).where(StudentActivity.student_id==user.id,StudentActivity.query_text.is_not(None)).order_by(StudentActivity.created_at.desc()).limit(20)).all()
    seeds.extend(recent)
    counts=dict(db.execute(select(Registration.event_id,func.count()).where(Registration.status==RegistrationStatus.REGISTERED).group_by(Registration.event_id)).all())
    for item in docs: item["registered_count"]=counts.get(UUID(item["id"]),0)
    selected=recommend_events(docs,profile.interests if profile else [],seeds,limit)
    return success({"items":[{**{k:v for k,v in event.items() if k!="search_text"},"reason":event["reason"]} for event in selected]},"Personalized recommendations")

@router.post("/events/{event_id}/register")
def register_event(event_id: UUID, db: Session=Depends(get_db), user: User=student):
    event=db.scalar(select(Event).where(Event.id==event_id).with_for_update())
    now=datetime.now(timezone.utc)
    if event is None or event.status!=EventStatus.APPROVED: raise HTTPException(404,"Approved event not found")
    if event.registration_deadline < now: raise HTTPException(400,"Registration deadline has passed")
    profile=db.get(StudentProfile,user.id)
    from app.services.student.participation import check_academic_eligibility, registration_state
    check_academic_eligibility(event.eligibility,profile)
    existing=db.scalar(select(Registration).where(Registration.event_id==event.id,Registration.student_id==user.id).with_for_update())
    if existing and existing.status!=RegistrationStatus.CANCELLED: raise HTTPException(409,"You already have an active registration")
    registered=db.scalar(select(func.count()).select_from(Registration).where(Registration.event_id==event.id,Registration.status==RegistrationStatus.REGISTERED)) or 0
    state=registration_state(registered,event.capacity)
    if existing:
        existing.status=state; existing.cancelled_at=None; reg=existing
    else:
        reg=Registration(id=uuid4(),event_id=event.id,student_id=user.id,status=state,registered_at=now)
        db.add(reg)
    db.flush()
    db.add(StudentActivity(id=uuid4(),student_id=user.id,event_id=event.id,activity=ActivityType.REGISTRATION))
    if state==RegistrationStatus.REGISTERED:
        create_registration_confirmation(db,reg,event,user.id)
        message="Registration confirmed"
    else:
        pref=db.get(NotificationPreference,user.id)
        if pref is None or pref.waitlist_updates:
            db.add(Notification(id=uuid4(),user_id=user.id,event_id=event.id,type="WAITLIST_UPDATE",title="Added to waitlist",body=f"You are on the waitlist for {event.title}.",sent_at=now))
        message="Added to event waitlist"
    db.commit()
    return success({"id":str(reg.id),"event_id":str(event.id),"status":reg.status.value,"registered_at":reg.registered_at.isoformat()},message,201)

@router.get("/my-events")
def my_events(page:int=Query(1,ge=1),page_size:int=Query(20,ge=1,le=100),db:Session=Depends(get_db),user:User=student):
    base=select(Registration).where(Registration.student_id==user.id)
    total=db.scalar(select(func.count()).select_from(base.subquery())) or 0
    rows=db.scalars(base.order_by(Registration.registered_at.desc()).offset((page-1)*page_size).limit(page_size)).all()
    event_ids=[r.event_id for r in rows]
    events_by_id={e.id:e for e in db.scalars(select(Event).where(Event.id.in_(event_ids))).all()} if event_ids else {}
    ordered_events=[events_by_id[r.event_id] for r in rows if r.event_id in events_by_id]
    serialized_by_id={item["id"]:item for item in events_data_bulk(db,ordered_events)}
    return success({"items":[{"registration_id":str(r.id),"status":r.status.value,"registered_at":r.registered_at.isoformat(),"event":serialized_by_id.get(str(r.event_id))} for r in rows],"pagination":page_info(page,page_size,total)},"Your registrations")

@router.delete("/my-events/{event_id}")
def cancel_registration(event_id:UUID,db:Session=Depends(get_db),user:User=student):
    event=db.scalar(select(Event).where(Event.id==event_id).with_for_update())
    if event is None: raise HTTPException(404,"Event not found")
    reg=db.scalar(select(Registration).where(Registration.event_id==event_id,Registration.student_id==user.id).with_for_update())
    if reg is None or reg.status==RegistrationStatus.CANCELLED: raise HTTPException(404,"Active registration not found")
    if datetime.now(timezone.utc)>=event.start_at: raise HTTPException(400,"Registration can only be cancelled before the event starts")
    promoted_user_id=None
    if reg.status==RegistrationStatus.REGISTERED:
        reg.status=RegistrationStatus.CANCELLED
        db.flush()
        next_waiting=db.scalar(select(Registration).where(Registration.event_id==event_id,Registration.status==RegistrationStatus.WAITLISTED).order_by(Registration.registered_at).limit(1).with_for_update())
        if next_waiting:
            next_waiting.status=RegistrationStatus.REGISTERED
            next_waiting.cancelled_at=None
            promoted_user_id=next_waiting.student_id
    else: reg.status=RegistrationStatus.CANCELLED
    db.add(StudentActivity(id=uuid4(),student_id=user.id,event_id=event_id,activity=ActivityType.CANCELLATION))
    db.commit()
    if promoted_user_id:
        from app.services.student.participation import notify_waitlist_promotion
        notify_waitlist_promotion(promoted_user_id,event_id)
    return success({"event_id":str(event_id),"status":"CANCELLED"},"Registration cancelled")

@router.get("/favourites")
def get_favourites(page:int=Query(1,ge=1),page_size:int=Query(20,ge=1,le=100),db:Session=Depends(get_db),user:User=student):
    base=select(Favourite).where(Favourite.student_id==user.id)
    total=db.scalar(select(func.count()).select_from(base.subquery())) or 0
    rows=db.scalars(base.order_by(Favourite.created_at.desc()).offset((page-1)*page_size).limit(page_size)).all()
    event_ids=[r.event_id for r in rows]
    events_by_id={e.id:e for e in db.scalars(select(Event).where(Event.id.in_(event_ids))).all()} if event_ids else {}
    items=events_data_bulk(db,[events_by_id[r.event_id] for r in rows if r.event_id in events_by_id])
    return success({"items":items,"pagination":page_info(page,page_size,total)},"Favourites")

@router.post("/favourites/{event_id}")
def add_favourite(event_id:UUID,db:Session=Depends(get_db),user:User=student):
    event=db.get(Event,event_id)
    if event is None or event.status!=EventStatus.APPROVED: raise HTTPException(404,"Approved event not found")
    existing=db.get(Favourite,(user.id,event_id))
    if existing: return success({"event_id":str(event_id)},"Already in favourites")
    db.add(Favourite(student_id=user.id,event_id=event_id)); db.add(StudentActivity(id=uuid4(),student_id=user.id,event_id=event_id,activity=ActivityType.FAVOURITE_ADD)); db.commit()
    return success({"event_id":str(event_id)},"Favourite added",201)

@router.delete("/favourites/{event_id}")
def remove_favourite(event_id:UUID,db:Session=Depends(get_db),user:User=student):
    row=db.get(Favourite,(user.id,event_id))
    if row is None: raise HTTPException(404,"Favourite not found")
    db.delete(row); db.add(StudentActivity(id=uuid4(),student_id=user.id,event_id=event_id,activity=ActivityType.FAVOURITE_REMOVE)); db.commit()
    return success({"event_id":str(event_id)},"Favourite removed")

@router.get("/profile")
def get_profile(db:Session=Depends(get_db),user:User=student):
    p=db.get(StudentProfile,user.id)
    return success({"id":str(user.id),"email":user.email,"full_name":user.full_name,"major":p.major if p else None,"academic_year":p.academic_year if p else None,"interests":p.interests if p else [],"skills":p.skills if p else []},"Student profile")

@router.put("/profile")
def update_profile(payload:ProfileUpdate,db:Session=Depends(get_db),user:User=student):
    user.full_name=payload.full_name.strip(); profile=db.get(StudentProfile,user.id)
    if profile is None: raise HTTPException(404,"Student profile not found")
    profile.major=payload.major; profile.academic_year=payload.academic_year; profile.interests=payload.interests; profile.skills=payload.skills
    db.commit(); return get_profile(db,user)

@router.get("/preferences")
def get_preferences(db:Session=Depends(get_db),user:User=student):
    p=db.get(NotificationPreference,user.id)
    if not p: raise HTTPException(404,"Notification preferences not found")
    return success({"registration_confirmations":p.registration_confirmations,"event_reminders":p.event_reminders,"deadline_reminders":p.deadline_reminders,"waitlist_updates":p.waitlist_updates,"personalized":p.personalized},"Notification preferences")

@router.put("/preferences")
def set_preferences(payload:PreferencesUpdate,db:Session=Depends(get_db),user:User=student):
    p=db.get(NotificationPreference,user.id)
    if not p: raise HTTPException(404,"Notification preferences not found")
    for key,value in payload.model_dump().items(): setattr(p,key,value)
    db.commit(); return get_preferences(db,user)

@router.get("/notifications")
def get_notifications(unread_only:bool=False,page:int=Query(1,ge=1),page_size:int=Query(20,ge=1,le=100),db:Session=Depends(get_db),user:User=student):
    base=select(Notification).where(Notification.user_id==user.id,Notification.sent_at.is_not(None))
    if unread_only: base=base.where(Notification.read_at.is_(None))
    total=db.scalar(select(func.count()).select_from(base.subquery())) or 0
    rows=db.scalars(base.order_by(Notification.created_at.desc()).offset((page-1)*page_size).limit(page_size)).all()
    items=[{"id":str(n.id),"event_id":str(n.event_id) if n.event_id else None,"type":n.type.value,"title":n.title,"body":n.body,"created_at":n.created_at.isoformat(),"read_at":n.read_at.isoformat() if n.read_at else None} for n in rows]
    return success({"items":items,"pagination":page_info(page,page_size,total)},"Notifications")

@router.patch("/notifications/{notification_id}/read")
def mark_notification(notification_id:UUID,payload:NotificationRead,db:Session=Depends(get_db),user:User=student):
    n=db.scalar(select(Notification).where(Notification.id==notification_id,Notification.user_id==user.id,Notification.sent_at.is_not(None)))
    if not n: raise HTTPException(404,"Notification not found")
    n.read_at=datetime.now(timezone.utc) if payload.read else None; db.commit()
    return success({"id":str(n.id),"read":n.read_at is not None},"Notification updated")

@router.post("/events/{event_id}/feedback")
def submit_feedback(event_id:UUID,payload:FeedbackCreate,db:Session=Depends(get_db),user:User=student):
    event=db.get(Event,event_id)
    reg=db.scalar(select(Registration).where(Registration.event_id==event_id,Registration.student_id==user.id,Registration.status==RegistrationStatus.REGISTERED))
    attendance=db.scalar(select(Attendance).join(Registration,Registration.id==Attendance.registration_id).where(Registration.event_id==event_id,Registration.student_id==user.id,Attendance.status.in_([AttendanceStatus.PRESENT,AttendanceStatus.LATE])))
    if not event or event.status.value!="COMPLETED" or not reg or not attendance: raise HTTPException(403,"Feedback is available after attending a completed event")
    existing=db.scalar(select(Feedback).where(Feedback.event_id==event_id,Feedback.student_id==user.id))
    if existing: raise HTTPException(409,"Feedback has already been submitted")
    row=Feedback(id=uuid4(),event_id=event_id,student_id=user.id,rating=payload.rating,comment=payload.comment)
    db.add(row); db.add(StudentActivity(id=uuid4(),student_id=user.id,event_id=event_id,activity=ActivityType.FEEDBACK_SUBMIT)); db.commit()
    return success({"id":str(row.id),"event_id":str(event_id),"rating":row.rating,"comment":row.comment},"Feedback submitted",201)

