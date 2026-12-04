from fastapi import APIRouter, Depends
from app.core.responses import success
from app.core.security import get_current_user
from app.models.entities import User
router = APIRouter(prefix="/auth", tags=["auth"])
@router.get("/me")
def me(user: User = Depends(get_current_user)):
    return success({"id":str(user.id),"email":user.email,"full_name":user.full_name,"role":user.role.value,"is_active":user.is_active},"Current user")
