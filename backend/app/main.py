"""FastAPI application entry point."""

from __future__ import annotations

import json
import logging
from typing import Any

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.api.routes import router
from app.api.schemas import ErrorResponse
from app.config import settings
from app.errors import AppError, ErrorCode

logging.basicConfig(level=logging.INFO, format="%(message)s")
logger = logging.getLogger("metadata_api")

app = FastAPI(
    title="Metadata Extractor API",
    description="Stateless, privacy-conscious image metadata analysis.",
    version="1.0.0",
    telemetry={
        "tracing": False,
        "metrics": False,
        "logs": False,
        "operation_spans": False,
        "auto_configure": False,
    },
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)
app.include_router(router)


@app.middleware("http")
async def safe_failure_boundary(request: Request, call_next: Any) -> Response:
    try:
        return await call_next(request)
    except Exception:
        logger.error(
            json.dumps(
                {"event": "unexpected_request_failure", "route": request.url.path},
                separators=(",", ":"),
            )
        )
        body = ErrorResponse(
            error={
                "code": ErrorCode.INTERNAL_ERROR.value,
                "message": "The server could not complete the request.",
            }
        )
        return JSONResponse(status_code=500, content=body.model_dump(mode="json"))


@app.exception_handler(AppError)
async def app_error_handler(request: Request, exc: AppError) -> JSONResponse:
    del request
    body = ErrorResponse(
        error={"code": exc.code.value, "message": exc.message, "details": exc.details}
    )
    return JSONResponse(status_code=exc.status_code, content=body.model_dump(mode="json"))


@app.exception_handler(RequestValidationError)
async def validation_error_handler(request: Request, exc: RequestValidationError) -> JSONResponse:
    del request
    details = [
        {
            "field": ".".join(str(part) for part in error.get("loc", ())),
            "message": error.get("msg", "Invalid value."),
        }
        for error in exc.errors()
    ]
    body = ErrorResponse(
        error={
            "code": ErrorCode.VALIDATION_ERROR.value,
            "message": "The request did not match the required schema.",
            "details": details,
        }
    )
    return JSONResponse(status_code=422, content=body.model_dump(mode="json"))


@app.exception_handler(StarletteHTTPException)
async def http_error_handler(request: Request, exc: StarletteHTTPException) -> JSONResponse:
    del request
    codes = {
        400: ErrorCode.BAD_REQUEST,
        401: ErrorCode.UNAUTHORIZED,
        403: ErrorCode.FORBIDDEN,
        404: ErrorCode.NOT_FOUND,
        409: ErrorCode.CONFLICT,
        413: ErrorCode.PAYLOAD_TOO_LARGE,
        415: ErrorCode.UNSUPPORTED_MEDIA_TYPE,
        422: ErrorCode.VALIDATION_ERROR,
        502: ErrorCode.UPSTREAM_ERROR,
        503: ErrorCode.INTERNAL_ERROR,
    }
    code = codes.get(
        exc.status_code,
        ErrorCode.INTERNAL_ERROR if exc.status_code >= 500 else ErrorCode.BAD_REQUEST,
    )
    body = ErrorResponse(
        error={"code": code.value, "message": "The request could not be completed."}
    )
    return JSONResponse(
        status_code=exc.status_code,
        content=body.model_dump(mode="json"),
        headers=exc.headers,
    )
