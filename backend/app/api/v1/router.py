"""Versioned API router."""
from fastapi import APIRouter
from app.api.v1.shared.auth import router as auth_router
from app.api.v1.shared.events import router as events_router
from app.api.v1.student.router import router as student_router
from app.api.v1.organizer.router import router as organizer_router
from app.api.v1.admin.router import router as admin_router
api_router = APIRouter()
api_router.include_router(auth_router)
api_router.include_router(events_router)
api_router.include_router(student_router)
api_router.include_router(organizer_router)
api_router.include_router(admin_router)
