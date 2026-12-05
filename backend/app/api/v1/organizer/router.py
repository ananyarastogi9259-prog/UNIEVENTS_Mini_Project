"""Organizer club, event, participation, attendance, feedback, and analytics routes."""
from datetime import datetime, timezone
from uuid import UUID, uuid4
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session
from app.core.config import get_settings
from app.core.responses import page_info, success
from app.core.security import require_roles
from app.db import get_db
from app.models.entities import (AdminAuditLog, AppRole, Attendance, AttendanceStatus, Category, Club, ClubMember, ClubMemberRole, ClubStatus, Event, EventStatus, EventTag, Feedback, MembershipStatus, Registration, RegistrationStatus, User)
from app.schemas.api import AttendanceMark, ClubCreate, ClubVerify, EventCreate, EventUpdate
from app.services.organizer.analytics import build_performance_report
from app.services.shared.common import event_data, events_data_bulk, require_club_access
router=APIRouter(prefix="/organizer",tags=["organizer"])
organizer=Depends(require_roles(AppRole.ORGANIZER))

def _owned_club_ids(db:Session,user:User)->list[UUID]:
    return list(db.scalars(select(ClubMember.club_id).join(Club,Club.id==ClubMember.club_id).where(ClubMember.user_id==user.id,ClubMember.status==MembershipStatus.APPROVED,Club.status==ClubStatus.APPROVED)).all())

@router.post("/clubs")
def create_club(payload:ClubCreate,db:Session=Depends(get_db),user:User=organizer):
    row=Club(id=uuid4(),name=payload.name.strip(),slug=payload.slug,description=payload.description,category_id=payload.category_id,logo_url=str(payload.logo_url) if payload.logo_url else None,status=ClubStatus.PENDING,created_by=user.id)
    db.add(row); db.commit()
    return success({"id":str(row.id),"name":row.name,"slug":row.slug,"status":row.status.value,"created_by":str(user.id)},"Club submitted for verification",201)

@router.get("/clubs")
def list_clubs(db:Session=Depends(get_db),user:User=organizer):
    rows=db.scalars(select(Club).join(ClubMember,ClubMember.club_id==Club.id).where(ClubMember.user_id==user.id)).all()
    return success({"items":[{"id":str(c.id),"name":c.name,"slug":c.slug,"status":c.status.value,"member_role":(db.get(ClubMember,(c.id,user.id)).member_role.value)} for c in rows]},"Your clubs")

@router.post("/clubs/{club_id}/join")
def request_club_membership(club_id:UUID,db:Session=Depends(get_db),user:User=organizer):
    club=db.get(Club,club_id)
    if not club or club.status!=ClubStatus.APPROVED: raise HTTPException(404,"Approved club not found")
    member=db.get(ClubMember,(club_id,user.id))
    if member: raise HTTPException(409,"A membership record already exists; contact a club lead to review it")
    db.add(ClubMember(club_id=club_id,user_id=user.id,member_role=ClubMemberRole.MEMBER,status=MembershipStatus.PENDING))
    db.commit(); return success({"club_id":str(club_id),"status":"PENDING"},"Membership request submitted",201)

@router.get("/clubs/{club_id}/members")
def list_members(club_id:UUID,db:Session=Depends(get_db),user:User=organizer):
    require_club_access(db,user.id,club_id)
    rows=db.scalars(select(ClubMember).where(ClubMember.club_id==club_id).order_by(ClubMember.requested_at)).all()
    return success({"items":[{"user_id":str(m.user_id),"full_name":(db.get(User,m.user_id).full_name if db.get(User,m.user_id) else ""),"member_role":m.member_role.value,"status":m.status.value,"requested_at":m.requested_at.isoformat()} for m in rows]},"Club members")

@router.patch("/clubs/{club_id}/members/{member_id}")
def review_member(club_id:UUID,member_id:UUID,approved:bool=Query(...),db:Session=Depends(get_db),user:User=organizer):
    require_club_access(db,user.id,club_id)
    member=db.get(ClubMember,(club_id,member_id))
    if not member: raise HTTPException(404,"Membership request not found")
    if member.member_role==ClubMemberRole.OWNER: raise HTTPException(400,"The club owner membership cannot be changed")
    member.status=MembershipStatus.APPROVED if approved else MembershipStatus.REJECTED; member.reviewed_by=user.id; member.reviewed_at=datetime.now(timezone.utc)
    db.commit(); return success({"club_id":str(club_id),"user_id":str(member_id),"status":member.status.value},"Membership updated")

@router.post("/events")
def create_event(payload:EventCreate,db:Session=Depends(get_db),user:User=organizer):
    require_club_access(db,user.id,payload.club_id)
    category=db.get(Category,payload.category_id)
    if category is None or not category.is_active: raise HTTPException(400,"An active event category is required")
    status=EventStatus.PENDING if payload.submit else EventStatus.DRAFT
    row=Event(id=uuid4(),club_id=payload.club_id,category_id=payload.category_id,created_by=user.id,title=payload.title.strip(),description=payload.description.strip(),event_type=payload.event_type,venue=payload.venue,meeting_url=str(payload.meeting_url) if payload.meeting_url else None,start_at=payload.start_at,end_at=payload.end_at,registration_deadline=payload.registration_deadline,capacity=payload.capacity,eligibility=payload.eligibility,poster_url=str(payload.poster_url) if payload.poster_url else None,registration_fee=payload.registration_fee,status=status)
    db.add(row)
    for tag in dict.fromkeys(t.strip() for t in payload.tags if t.strip()): db.add(EventTag(id=uuid4(),event_id=row.id,tag=tag[:80]))
    db.commit(); db.refresh(row)
    return success(event_data(db,row),"Event submitted for approval" if payload.submit else "Event saved as draft",201)

@router.get("/events")
def list_events(status_filter:EventStatus|None=None,club_id:UUID|None=None,page:int=Query(1,ge=1),page_size:int=Query(20,ge=1,le=100),db:Session=Depends(get_db),user:User=organizer):
    club_ids=_owned_club_ids(db,user)
    if club_id and club_id not in club_ids: raise HTTPException(403,"Approved membership in this club is required")
    base=select(Event).where(Event.club_id.in_([club_id] if club_id else club_ids))
    if status_filter: base=base.where(Event.status==status_filter)
    total=db.scalar(select(func.count()).select_from(base.subquery())) or 0
    rows=db.scalars(base.order_by(Event.start_at.desc()).offset((page-1)*page_size).limit(page_size)).all()
    return success({"items":events_data_bulk(db,rows),"pagination":page_info(page,page_size,total)},"Organizer events")

@router.get("/events/{event_id}")
def get_event(event_id:UUID,db:Session=Depends(get_db),user:User=organizer):
    event=db.get(Event,event_id)
    if not event: raise HTTPException(404,"Event not found")
    require_club_access(db,user.id,event.club_id)
    return success(event_data(db,event),"Event")

@router.put("/events/{event_id}")
def update_event(event_id:UUID,payload:EventUpdate,db:Session=Depends(get_db),user:User=organizer):
    event=db.get(Event,event_id)
    if not event: raise HTTPException(404,"Event not found")
    require_club_access(db,user.id,event.club_id)
    if event.status not in (EventStatus.DRAFT,EventStatus.REJECTED): raise HTTPException(400,"Only draft or rejected events can be edited; submit changes as a new review")
    changes=payload.model_dump(exclude_unset=True)
    submit=changes.pop("submit",False)
    tags=changes.pop("tags",None)
    changes={k:v for k,v in changes.items() if v is not None or k in ("venue","meeting_url","poster_url")}
    if "category_id" in changes:
        category=db.get(Category,changes["category_id"])
        if category is None or not category.is_active: raise HTTPException(400,"An active event category is required")
    for k,v in changes.items(): setattr(event,k,str(v) if k in ("poster_url","meeting_url") and v is not None else v)
    effective_type=changes.get("event_type") or event.event_type
    if effective_type.value in ("IN_PERSON","HYBRID") and not event.venue: raise HTTPException(422,"Venue is required")
    if effective_type.value in ("ONLINE","HYBRID") and not event.meeting_url: raise HTTPException(422,"Meeting URL is required")
    if event.end_at<=event.start_at or event.registration_deadline>event.start_at: raise HTTPException(422,"Event times or deadline are invalid")
    if tags is not None:
        db.query(EventTag).filter(EventTag.event_id==event.id).delete()
        for tag in dict.fromkeys(t.strip() for t in tags if t.strip()): db.add(EventTag(id=uuid4(),event_id=event.id,tag=tag[:80]))
    if submit: event.status=EventStatus.PENDING
    db.commit(); db.refresh(event)
    return success(event_data(db,event),"Event submitted for approval" if submit else "Event updated")

@router.get("/events/{event_id}/registrations")
def event_registrations(event_id:UUID,status_filter:RegistrationStatus|None=None,page:int=Query(1,ge=1),page_size:int=Query(20,ge=1,le=100),db:Session=Depends(get_db),user:User=organizer):
    event=db.get(Event,event_id)
    if not event: raise HTTPException(404,"Event not found")
    require_club_access(db,user.id,event.club_id)
    base=select(Registration).where(Registration.event_id==event_id)
    if status_filter: base=base.where(Registration.status==status_filter)
    total=db.scalar(select(func.count()).select_from(base.subquery())) or 0
    regs=db.scalars(base.order_by(Registration.registered_at).offset((page-1)*page_size).limit(page_size)).all()
    items=[]
    for r in regs:
        person=db.get(User,r.student_id); att=db.get(Attendance,r.id)
        items.append({"registration_id":str(r.id),"student_id":str(r.student_id),"full_name":person.full_name if person else "","email":person.email if person else "","status":r.status.value,"registered_at":r.registered_at.isoformat(),"attendance":att.status.value if att else None})
    return success({"items":items,"pagination":page_info(page,page_size,total)},"Event registrations")

@router.post("/events/{event_id}/attendance")
def mark_attendance(event_id:UUID,payload:AttendanceMark,db:Session=Depends(get_db),user:User=organizer):
    event=db.get(Event,event_id)
    if not event: raise HTTPException(404,"Event not found")
    require_club_access(db,user.id,event.club_id)
    if datetime.now(timezone.utc)<event.start_at: raise HTTPException(400,"Attendance can be marked after the event begins")
    reg=db.scalar(select(Registration).where(Registration.id==payload.registration_id,Registration.event_id==event_id,Registration.status==RegistrationStatus.REGISTERED))
    if not reg: raise HTTPException(404,"Active registration not found for this event")
    row=db.get(Attendance,reg.id)
    if row: row.status=payload.status; row.marked_by=user.id; row.marked_at=datetime.now(timezone.utc)
    else: row=Attendance(registration_id=reg.id,status=payload.status,marked_by=user.id); db.add(row)
    db.commit(); return success({"registration_id":str(reg.id),"status":row.status.value},"Attendance saved")

@router.get("/events/{event_id}/feedback")
def event_feedback(event_id:UUID,page:int=Query(1,ge=1),page_size:int=Query(20,ge=1,le=100),db:Session=Depends(get_db),user:User=organizer):
    event=db.get(Event,event_id)
    if not event: raise HTTPException(404,"Event not found")
    require_club_access(db,user.id,event.club_id)
    base=select(Feedback).where(Feedback.event_id==event_id)
    total=db.scalar(select(func.count()).select_from(base.subquery())) or 0
    rows=db.scalars(base.order_by(Feedback.created_at.desc()).offset((page-1)*page_size).limit(page_size)).all()
    return success({"items":[{"id":str(f.id),"student_id":str(f.student_id),"rating":f.rating,"comment":f.comment,"created_at":f.created_at.isoformat()} for f in rows],"pagination":page_info(page,page_size,total)},"Event feedback")

@router.get("/analytics")
def analytics(club_id:UUID|None=None,db:Session=Depends(get_db),user:User=organizer):
    club_ids=_owned_club_ids(db,user)
    if club_id and club_id not in club_ids: raise HTTPException(403,"Approved membership in this club is required")
    scope=[club_id] if club_id else club_ids
    events=db.scalars(select(Event).where(Event.club_id.in_(scope))).all() if scope else []
    ids=[e.id for e in events]
    registrations={eid:n for eid,n in db.execute(select(Registration.event_id,func.count()).where(Registration.event_id.in_(ids),Registration.status==RegistrationStatus.REGISTERED).group_by(Registration.event_id)).all()} if ids else {}
    rows=[]
    for e in events:
        if e.status!=EventStatus.COMPLETED: continue
        total=registrations.get(e.id,0)
        att=db.scalar(select(func.count()).select_from(Attendance).join(Registration,Registration.id==Attendance.registration_id).where(Registration.event_id==e.id,Attendance.status.in_([AttendanceStatus.PRESENT,AttendanceStatus.LATE]))) or 0
        avg=db.scalar(select(func.avg(Feedback.rating)).where(Feedback.event_id==e.id)) or 0
        rows.append({"event_id":str(e.id),"registrations":total,"attendance":att,"capacity_utilization":total/max(e.capacity,1),"average_rating":float(avg),"capacity":e.capacity,"category_id":str(e.category_id),"event_type":e.event_type.value,"start_at":e.start_at,"end_at":e.end_at})
    future=[{"event_id":str(e.id),"capacity":e.capacity,"category_id":str(e.category_id),"event_type":e.event_type.value,"start_at":e.start_at,"end_at":e.end_at} for e in events if e.status==EventStatus.APPROVED and e.start_at>datetime.now(timezone.utc)]
    model=build_performance_report(rows,future,get_settings().ml_min_history)
    return success({"event_count":len(events),"pending_events":sum(e.status==EventStatus.PENDING for e in events),"approved_events":sum(e.status==EventStatus.APPROVED for e in events),"registration_count":sum(registrations.values()),"historical_performance":model,"per_event":[{"event_id":str(e.id),"title":e.title,"status":e.status.value,"registrations":registrations.get(e.id,0)} for e in events]},"Organizer analytics")



