"""Validated API contracts for the metadata investigation service."""

from __future__ import annotations

from typing import Annotated, Any, Literal

from pydantic import AliasChoices, BaseModel, ConfigDict, Field


class ApiModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


class FileSummary(ApiModel):
    name: str = Field(min_length=1, max_length=255)
    size_bytes: int = Field(ge=0)
    media_type: str
    format: str | None = None
    width: int | None = Field(default=None, ge=1)
    height: int | None = Field(default=None, ge=1)


class TimestampFindings(ApiModel):
    original: str | None = None
    digitized: str | None = None
    modified: str | None = None
    inconsistencies: list[str] = Field(default_factory=list)


class GPSFindings(ApiModel):
    present: bool
    latitude: float | None = Field(default=None, ge=-90, le=90)
    longitude: float | None = Field(default=None, ge=-180, le=180)


class AnalysisResponse(ApiModel):
    file: FileSummary
    hash: str = Field(pattern=r"^[a-f0-9]{64}$")
    metadata: dict[str, Any] = Field(default_factory=dict)
    timestamps: TimestampFindings
    gps: GPSFindings
    missing: list[str] = Field(default_factory=list)
    flags: list[str] = Field(default_factory=list)


class ComparisonField(ApiModel):
    field: str
    value_a: Any | None = None
    value_b: Any | None = None
    result: Literal["match", "different", "unavailable"]


class ComparisonResponse(ApiModel):
    fields: list[ComparisonField]
    matches: list[str]
    differences: list[str]
    unavailable: list[str]


class ReportRequest(ApiModel):
    analysis: dict[str, Any] | ComparisonResponse
    privacy_notice: str = Field(min_length=1, max_length=2000)


class GeocodeRequest(ApiModel):
    latitude: float = Field(ge=-90, le=90, allow_inf_nan=False)
    longitude: float = Field(ge=-180, le=180, allow_inf_nan=False)


class GeocodeResponse(ApiModel):
    display_name: str
    provider_notice: str


class HealthResponse(ApiModel):
    status: Literal["healthy", "degraded", "unhealthy"]
    services: dict[str, bool]


class ErrorDetail(ApiModel):
    code: str
    message: str
    details: Any | None = None


class ErrorResponse(ApiModel):
    error: ErrorDetail


class ReportFinding(ApiModel):
    label: str = Field(min_length=1, max_length=200)
    value: str = Field(max_length=4000)
    evidence: str = Field(max_length=1000)
    status: Literal["verified", "present", "different", "unavailable"]


class FrontendReportRequest(ApiModel):
    title: str = Field(min_length=1, max_length=200)
    file_name: str = Field(
        min_length=1,
        max_length=255,
        validation_alias=AliasChoices("fileName", "file_name"),
    )
    findings: list[ReportFinding] = Field(max_length=250)
    privacy_notice: str = Field(
        min_length=1,
        max_length=2000,
        validation_alias=AliasChoices("privacyNotice", "privacy_notice"),
    )


ReportPayload = Annotated[ReportRequest | FrontendReportRequest, Field()]
