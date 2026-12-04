"""Shared API envelope and serialization helpers."""
from math import ceil
from typing import Any
from fastapi.responses import JSONResponse

def success(data: Any, message: str = "Success", status_code: int = 200) -> JSONResponse:
    return JSONResponse(status_code=status_code, content={"success": True, "message": message, "data": data})

def page_info(page: int, page_size: int, total: int) -> dict[str, int]:
    return {"page": page, "page_size": page_size, "total_items": total, "total_pages": ceil(total / page_size) if total else 0}
