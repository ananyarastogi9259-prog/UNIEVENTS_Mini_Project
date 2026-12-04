"""Administrator moderation, user management, and platform analytics routes."""
from datetime import datetime, timezone
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session
from app.core.responses import page_info, success
from app.core.security import require_roles
from app.db import get_db
from app.models.entities import (AdminAuditLog, AppRole, Attendance, AttendanceStatus, Category, Club, ClubStatus, Event, EventStatus, Feedback, Notification, Registration, RegistrationStatus, StudentActivity, User)
from app.schemas.api import CategoryCreate, CategoryUpdate, ClubVerify, EventReview, UserRoleUpdate, UserStatusUpdate
from app.services.admin.audit import record_admin_action
router=APIRouter(prefix="/admin",tags=["admin"])
admin=Depends(require_roles(AppRole.ADMIN))

def audit(db:Session,user:User,action:str,entity_type:str,entity_id:UUID|None,details:dict|None=None):
    record_admin_action(db,user,action,entity_type,entity_id,details)

@router.get("/dashboard")
def dashboard(db:Session=Depends(get_db),user:User=admin):
    return success({"users":db.scalar(select(func.count()).select_from(User)) or 0,"students":db.scalar(select(func.count()).select_from(User).where(User.role==AppRole.STUDENT)) or 0,"organizers":db.scalar(select(func.count()).select_from(User).where(User.role==AppRole.ORGANIZER)) or 0,"pending_clubs":db.scalar(select(func.count()).select_from(Club).where(Club.status==ClubStatus.PENDING)) or 0,"pending_events":db.scalar(select(func.count()).select_from(Event).where(Event.status==EventStatus.PENDING)) or 0,"approved_events":db.scalar(select(func.count()).select_from(Event).where(Event.status==EventStatus.APPROVED)) or 0,"registrations":db.scalar(select(func.count()).select_from(Registration).where(Registration.status==RegistrationStatus.REGISTERED)) or 0},"Admin dashboard")

@router.get("/events/pending")
def pending_events(page:int=Query(1,ge=1),page_size:int=Query(20,ge=1,le=100),db:Session=Depends(get_db),user:User=admin):
    base=select(Event).where(Event.status==EventStatus.PENDING); total=db.scalar(select(func.count()).select_from(base.subquery())) or 0
    rows=db.scalars(base.order_by(Event.created_at).offset((page-1)*page_size).limit(page_size)).all()
    from app.services.shared.common import event_data
    return success({"items":[event_data(db,e) for e in rows],"pagination":page_info(page,page_size,total)},"Pending events")

@router.get("/events")
def all_events(status_filter:EventStatus|None=None,page:int=Query(1,ge=1),page_size:int=Query(20,ge=1,le=100),db:Session=Depends(get_db),user:User=admin):
    base=select(Event)
    if status_filter: base=base.where(Event.status==status_filter)
    total=db.scalar(select(func.count()).select_from(base.subquery())) or 0
    rows=db.scalars(base.order_by(Event.created_at.desc()).offset((page-1)*page_size).limit(page_size)).all()
    from app.services.shared.common import event_data
    return success({"items":[event_data(db,e) for e in rows],"pagination":page_info(page,page_size,total)},"All events")

@router.patch("/events/{event_id}/approve")
def approve_event(event_id:UUID,db:Session=Depends(get_db),user:User=admin):
    event=db.scalar(select(Event).where(Event.id==event_id).with_for_update())
    if not event: raise HTTPException(404,"Event not found")
    if event.status!=EventStatus.PENDING: raise HTTPException(400,"Only pending events can be approved")
    event.status=EventStatus.APPROVED; event.reviewed_by=user.id; event.reviewed_at=datetime.now(timezone.utc); event.rejection_reason=None
    audit(db,user,"EVENT_APPROVED","event",event.id,{"club_id":str(event.club_id)})
    db.commit(); return success({"id":str(event.id),"status":event.status.value},"Event approved")

@router.patch("/events/{event_id}/reject")
def reject_event(event_id:UUID,payload:EventReview,db:Session=Depends(get_db),user:User=admin):
    event=db.scalar(select(Event).where(Event.id==event_id).with_for_update())
    if not event: raise HTTPException(404,"Event not found")
    if event.status!=EventStatus.PENDING: raise HTTPException(400,"Only pending events can be rejected")
    event.status=EventStatus.REJECTED; event.reviewed_by=user.id; event.reviewed_at=datetime.now(timezone.utc); event.rejection_reason=payload.reason
    audit(db,user,"EVENT_REJECTED","event",event.id,{"reason":payload.reason})
    db.commit(); return success({"id":str(event.id),"status":event.status.value,"rejection_reason":event.rejection_reason},"Event rejected")

@router.get("/clubs/pending")
def pending_clubs(page:int=Query(1,ge=1),page_size:int=Query(20,ge=1,le=100),db:Session=Depends(get_db),user:User=admin):
    base=select(Club).where(Club.status==ClubStatus.PENDING); total=db.scalar(select(func.count()).select_from(base.subquery())) or 0
    rows=db.scalars(base.order_by(Club.created_at).offset((page-1)*page_size).limit(page_size)).all()
    return success({"items":[{"id":str(c.id),"name":c.name,"slug":c.slug,"description":c.description,"created_by":str(c.created_by),"created_at":c.created_at.isoformat()} for c in rows],"pagination":page_info(page,page_size,total)},"Pending clubs")

@router.patch("/clubs/{club_id}/verify")
def verify_club(club_id:UUID,payload:ClubVerify,db:Session=Depends(get_db),user:User=admin):
    club=db.scalar(select(Club).where(Club.id==club_id).with_for_update())
    if not club: raise HTTPException(404,"Club not found")
    if club.status not in (ClubStatus.PENDING,ClubStatus.REJECTED): raise HTTPException(400,"Club is not awaiting verification")
    club.status=ClubStatus.APPROVED if payload.approved else ClubStatus.REJECTED; club.reviewed_by=user.id; club.reviewed_at=datetime.now(timezone.utc); club.review_reason=payload.reason
    audit(db,user,"CLUB_VERIFIED" if payload.approved else "CLUB_REJECTED","club",club.id,{"reason":payload.reason})
    db.commit(); return success({"id":str(club.id),"status":club.status.value,"review_reason":club.review_reason},"Club verification updated")

@router.get("/users")
def users(q:str|None=None,role:AppRole|None=None,page:int=Query(1,ge=1),page_size:int=Query(20,ge=1,le=100),db:Session=Depends(get_db),user:User=admin):
    base=select(User)
    if q: base=base.where(User.email.ilike(f"%{q}%")|User.full_name.ilike(f"%{q}%"))
    if role: base=base.where(User.role==role)
    total=db.scalar(select(func.count()).select_from(base.subquery())) or 0
    rows=db.scalars(base.order_by(User.created_at.desc()).offset((page-1)*page_size).limit(page_size)).all()
    return success({"items":[{"id":str(r.id),"email":r.email,"full_name":r.full_name,"role":r.role.value,"is_active":r.is_active,"created_at":r.created_at.isoformat()} for r in rows],"pagination":page_info(page,page_size,total)},"Users")

@router.patch("/users/{user_id}/status")
def user_status(user_id:UUID,payload:UserStatusUpdate,db:Session=Depends(get_db),user:User=admin):
    target=db.scalar(select(User).where(User.id==user_id).with_for_update())
    if not target: raise HTTPException(404,"User not found")
    if target.id==user.id and not payload.is_active: raise HTTPException(400,"You cannot deactivate your own account")
    if target.role==AppRole.ADMIN and target.is_active and not payload.is_active:
        active_admins=db.scalar(select(func.count()).select_from(User).where(User.role==AppRole.ADMIN,User.is_active.is_(True))) or 0
        if active_admins<=1: raise HTTPException(400,"At least one active administrator must remain")
    target.is_active=payload.is_active
    audit(db,user,"USER_STATUS_CHANGED","user",target.id,{"is_active":target.is_active})
    db.commit(); return success({"id":str(target.id),"is_active":target.is_active},"User status updated")

@router.patch("/users/{user_id}/role")
def user_role(user_id:UUID,payload:UserRoleUpdate,db:Session=Depends(get_db),user:User=admin):
    target=db.scalar(select(User).where(User.id==user_id).with_for_update())
    if not target: raise HTTPException(404,"User not found")
    if target.id==user.id and payload.role!=AppRole.ADMIN: raise HTTPException(400,"You cannot remove your own administrator role")
    if target.role==AppRole.ADMIN and payload.role!=AppRole.ADMIN:
        active_admins=db.scalar(select(func.count()).select_from(User).where(User.role==AppRole.ADMIN,User.is_active.is_(True))) or 0
        if target.is_active and active_admins<=1: raise HTTPException(400,"At least one active administrator must remain")
    previous=target.role; target.role=payload.role
    audit(db,user,"USER_ROLE_CHANGED","user",target.id,{"previous_role":previous.value,"role":target.role.value})
    db.commit(); return success({"id":str(target.id),"role":target.role.value},"User role updated")

@router.post("/categories")
def create_category(payload:CategoryCreate,db:Session=Depends(get_db),user:User=admin):
    row=Category(id=__import__("uuid").uuid4(),name=payload.name.strip(),slug=payload.slug,description=payload.description)
    db.add(row); audit(db,user,"CATEGORY_CREATED","category",row.id,{"slug":row.slug}); db.commit()
    return success({"id":str(row.id),"name":row.name,"slug":row.slug},"Category created",201)

@router.get("/categories")
def list_categories(db:Session=Depends(get_db),user:User=admin):
    rows=db.scalars(select(Category).order_by(Category.name)).all()
    return success({"items":[{"id":str(c.id),"name":c.name,"slug":c.slug,"description":c.description,"is_active":c.is_active} for c in rows]},"Categories")

@router.put("/categories/{category_id}")
def update_category(category_id:UUID,payload:CategoryUpdate,db:Session=Depends(get_db),user:User=admin):
    row=db.get(Category,category_id)
    if not row: raise HTTPException(404,"Category not found")
    for key,value in payload.model_dump(exclude_unset=True).items(): setattr(row,key,value)
    audit(db,user,"CATEGORY_UPDATED","category",row.id,{"slug":row.slug}); db.commit()
    return success({"id":str(row.id),"name":row.name,"slug":row.slug,"is_active":row.is_active},"Category updated")

@router.delete("/categories/{category_id}")
def deactivate_category(category_id:UUID,db:Session=Depends(get_db),user:User=admin):
    row=db.get(Category,category_id)
    if not row: raise HTTPException(404,"Category not found")
    row.is_active=False; audit(db,user,"CATEGORY_DEACTIVATED","category",row.id); db.commit()
    return success({"id":str(row.id),"is_active":False},"Category deactivated")

@router.get("/activity")
def activity(user_id:UUID|None=None,page:int=Query(1,ge=1),page_size:int=Query(50,ge=1,le=200),db:Session=Depends(get_db),user:User=admin):
    base=select(StudentActivity)
    if user_id: base=base.where(StudentActivity.student_id==user_id)
    total=db.scalar(select(func.count()).select_from(base.subquery())) or 0
    rows=db.scalars(base.order_by(StudentActivity.created_at.desc()).offset((page-1)*page_size).limit(page_size)).all()
    return success({"items":[{"id":str(r.id),"student_id":str(r.student_id),"event_id":str(r.event_id) if r.event_id else None,"activity":r.activity.value,"query_text":r.query_text,"created_at":r.created_at.isoformat()} for r in rows],"pagination":page_info(page,page_size,total)},"Student activity")

@router.get("/audit-logs")
def audit_logs(page:int=Query(1,ge=1),page_size:int=Query(50,ge=1,le=200),db:Session=Depends(get_db),user:User=admin):
    base=select(AdminAuditLog); total=db.scalar(select(func.count()).select_from(base.subquery())) or 0
    rows=db.scalars(base.order_by(AdminAuditLog.created_at.desc()).offset((page-1)*page_size).limit(page_size)).all()
    return success({"items":[{"id":r.id,"actor_id":str(r.actor_id) if r.actor_id else None,"action":r.action,"entity_type":r.entity_type,"entity_id":str(r.entity_id) if r.entity_id else None,"details":r.details,"created_at":r.created_at.isoformat()} for r in rows],"pagination":page_info(page,page_size,total)},"Admin audit log")

@router.get("/analytics")
def analytics(db:Session=Depends(get_db),user:User=admin):
    event_count=db.scalar(select(func.count()).select_from(Event)) or 0
    registration_count=db.scalar(select(func.count()).select_from(Registration).where(Registration.status==RegistrationStatus.REGISTERED)) or 0
    attendance_count=db.scalar(select(func.count()).select_from(Attendance).where(Attendance.status.in_([AttendanceStatus.PRESENT,AttendanceStatus.LATE]))) or 0
    category_rows=db.execute(select(Category.name,func.count(Event.id)).outerjoin(Event,Event.category_id==Category.id).group_by(Category.name).order_by(func.count(Event.id).desc())).all()
    status_rows=db.execute(select(Event.status,func.count()).group_by(Event.status)).all()
    rating=db.scalar(select(func.avg(Feedback.rating)))
    audit(db,user,"ADMIN_ANALYTICS_VIEWED","platform",None)
    db.commit()
    return success({"event_count":event_count,"registration_count":registration_count,"attendance_count":attendance_count,"attendance_rate":round(attendance_count/registration_count,4) if registration_count else None,"average_feedback_rating":float(rating) if rating is not None else None,"events_by_category":[{"category":name,"count":count} for name,count in category_rows],"events_by_status":[{"status":status.value,"count":count} for status,count in status_rows]},"Platform analytics")
