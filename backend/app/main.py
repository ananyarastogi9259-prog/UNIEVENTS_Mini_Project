import logging
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi import HTTPException
from fastapi.encoders import jsonable_encoder
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from app.core.config import get_settings
from app.api.v1.router import api_router
settings=get_settings()
app=FastAPI(title="UniEvents API",version="1.0.0",description="Role-secured college event platform API")
app.add_middleware(CORSMiddleware,allow_origins=list(settings.cors_origins),allow_credentials=True,allow_methods=["GET","POST","PUT","PATCH","DELETE"],allow_headers=["Authorization","Content-Type"])
@app.exception_handler(HTTPException)
async def http_error(_request:Request,exc:HTTPException):
    detail=exc.detail if isinstance(exc.detail,str) else "Request failed"
    return JSONResponse(status_code=exc.status_code,headers=exc.headers,content={"success":False,"message":detail,"data":None})
@app.exception_handler(RequestValidationError)
async def validation_error(_request:Request,exc:RequestValidationError):
    return JSONResponse(status_code=422,content={"success":False,"message":"Request validation failed","data":{"errors":jsonable_encoder(exc.errors())}})
@app.exception_handler(IntegrityError)
async def integrity_error(_request:Request,_exc:IntegrityError):
    return JSONResponse(status_code=409,content={"success":False,"message":"The operation conflicts with existing data or a database constraint","data":None})
@app.exception_handler(SQLAlchemyError)
async def database_error(_request:Request,exc:SQLAlchemyError):
    logging.exception("Database error", exc_info=exc)
    orig=getattr(exc,"orig",None)
    code=getattr(orig,"sqlstate",None)
    return JSONResponse(status_code=500,content={"success":False,"message":"Database operation failed","data":{"code":code} if code else None})
@app.exception_handler(Exception)
async def unexpected_error(_request:Request,_exc:Exception):
    return JSONResponse(status_code=500,content={"success":False,"message":"An unexpected server error occurred","data":None})
@app.get("/",tags=["system"])
def root(): return {"service":"UniEvents API","status":"ok","docs":"/docs","health":"/health"}
@app.get("/health",tags=["system"])
def health(): return {"status":"ok"}
@app.get("/health/ready",tags=["system"])
def readiness(check: str | None = None):
    from app.db import get_session_factory
    try:
        with get_session_factory()() as db:
            db.execute(text("select 1"))
            if check == "rls":
                db.rollback()
                db.info["supabase_claims"] = {"sub": "00000000-0000-0000-0000-000000000000", "role": "authenticated"}
                from app.models.entities import User
                from sqlalchemy import select
                db.scalar(select(User.id).limit(1))
                return {"status": "ready", "rls": "ok"}
        return {"status":"ready"}
    except SQLAlchemyError as exc:
        if check:
            orig = getattr(exc, "orig", exc)
            msg = str(orig).splitlines()[0] if orig else "unknown"
            if "://" in msg:
                msg = "connection error"
            return JSONResponse(status_code=500, content={"status": "error", "type": type(orig).__name__, "code": getattr(orig, "sqlstate", None), "detail": msg})
        raise
app.include_router(api_router,prefix="/api/v1")
