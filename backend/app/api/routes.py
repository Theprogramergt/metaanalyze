"""Stateless HTTP routes for image analysis and reports."""

from __future__ import annotations

import shutil
from typing import Annotated, Any

from fastapi import APIRouter, File, UploadFile
from fastapi.responses import Response
from starlette.concurrency import run_in_threadpool

from app.api.schemas import (
    AnalysisResponse,
    ComparisonResponse,
    ErrorResponse,
    FrontendReportRequest,
    GeocodeRequest,
    GeocodeResponse,
    HealthResponse,
    ReportPayload,
)
from app.config import settings
from app.errors import AppError, ErrorCode
from app.services.geocoding import NominatimReverseGeocoder
from app.services.image import MetadataImageService
from app.services.report import PdfReportService

router = APIRouter(prefix="/api")
image_service = MetadataImageService()
report_service = PdfReportService()
reverse_geocoder = NominatimReverseGeocoder(settings)


@router.get(
    "/health",
    response_model=HealthResponse,
    responses={503: {"model": HealthResponse}},
)
async def health() -> HealthResponse:
    exiftool_available = shutil.which("exiftool") is not None
    geocoding_available = settings.geocoding_enabled
    return HealthResponse(
        status="healthy",
        services={
            "image_extraction": True,
            "sha256": True,
            "exiftool": exiftool_available,
            "reverse_geocoding": geocoding_available,
        },
    )


@router.post(
    "/analyze",
    response_model=AnalysisResponse,
    responses={
        400: {"model": ErrorResponse},
        413: {"model": ErrorResponse},
        415: {"model": ErrorResponse},
        422: {"model": ErrorResponse},
        500: {"model": ErrorResponse},
    },
)
async def analyze(
    file: Annotated[UploadFile, File(description="Supported raster image: JPEG, PNG, TIFF, WebP, GIF, BMP, AVIF, HEIC/HEIF, or JPEG 2000")],
) -> AnalysisResponse:
    content = await _read_upload(file)
    return await run_in_threadpool(
        image_service.analyze,
        content,
        file.filename or "",
        file.content_type or "application/octet-stream",
    )


@router.post(
    "/compare",
    response_model=ComparisonResponse,
    responses={
        400: {"model": ErrorResponse},
        413: {"model": ErrorResponse},
        415: {"model": ErrorResponse},
        422: {"model": ErrorResponse},
        500: {"model": ErrorResponse},
    },
)
async def compare(
    file_a: Annotated[UploadFile, File(description="First supported raster image")],
    file_b: Annotated[UploadFile, File(description="Second supported raster image")],
) -> ComparisonResponse:
    content_a, content_b = await _read_upload(file_a), await _read_upload(file_b)
    analysis_a = await run_in_threadpool(
        image_service.analyze,
        content_a,
        file_a.filename or "",
        file_a.content_type or "application/octet-stream",
    )
    analysis_b = await run_in_threadpool(
        image_service.analyze,
        content_b,
        file_b.filename or "",
        file_b.content_type or "application/octet-stream",
    )
    return image_service.compare(analysis_a, analysis_b)


@router.post(
    "/report",
    response_class=Response,
    responses={
        200: {
            "description": "Generated PDF report",
            "content": {"application/pdf": {"schema": {"type": "string", "format": "binary"}}},
        },
        400: {"model": ErrorResponse},
        422: {"model": ErrorResponse},
        500: {"model": ErrorResponse},
    },
)
async def report(payload: ReportPayload) -> Response:
    if isinstance(payload, FrontendReportRequest):
        report_data: dict[str, Any] = {
            "title": payload.title,
            "file_name": payload.file_name,
            "findings": [finding.model_dump() for finding in payload.findings],
        }
        privacy_notice = payload.privacy_notice
    else:
        report_data = payload.analysis
        privacy_notice = payload.privacy_notice
    pdf = report_service.create_pdf(report_data, privacy_notice)
    return Response(
        content=pdf,
        media_type="application/pdf",
        headers={"Content-Disposition": 'attachment; filename="metadata-report.pdf"'},
    )


@router.post(
    "/geocode",
    response_model=GeocodeResponse,
    responses={
        403: {"model": ErrorResponse},
        404: {"model": ErrorResponse},
        422: {"model": ErrorResponse},
        502: {"model": ErrorResponse},
    },
)
async def geocode(coordinates: GeocodeRequest) -> GeocodeResponse:
    if not settings.geocoding_enabled:
        raise AppError(
            403,
            ErrorCode.FORBIDDEN,
            "OpenStreetMap place-name lookup is disabled. Enable it before requesting a lookup.",
        )
    display_name = await run_in_threadpool(
        reverse_geocoder.lookup,
        coordinates.latitude,
        coordinates.longitude,
    )
    return GeocodeResponse(
        display_name=display_name,
        provider_notice=(
            "These coordinates were sent to OpenStreetMap's Nominatim service "
            "after your explicit request. Place data © OpenStreetMap contributors (ODbL)."
        ),
    )


async def _read_upload(upload: UploadFile) -> bytes:
    try:
        if not upload.filename:
            raise AppError(400, ErrorCode.BAD_REQUEST, "An image filename is required.")
        content = await upload.read(settings.max_upload_bytes + 1)
        if len(content) > settings.max_upload_bytes:
            raise AppError(
                413,
                ErrorCode.PAYLOAD_TOO_LARGE,
                f"Each image must be no larger than {settings.max_upload_bytes} bytes.",
            )
        if not content:
            raise AppError(400, ErrorCode.BAD_REQUEST, "The uploaded image is empty.")
        return content
    finally:
        await upload.close()
