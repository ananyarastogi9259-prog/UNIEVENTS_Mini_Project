"""Auditable administrator operations."""
from uuid import UUID
from sqlalchemy.orm import Session
from app.models.entities import AdminAuditLog, User

def record_admin_action(db:Session,actor:User,action:str,entity_type:str,entity_id:UUID|None,details:dict|None=None)->None:
    db.add(AdminAuditLog(actor_id=actor.id,action=action,entity_type=entity_type,entity_id=entity_id,details=details or {}))
