"""Service boundaries for stateless metadata operations."""

from __future__ import annotations

from typing import Any, Protocol

from app.api.schemas import AnalysisResponse, ComparisonResponse


class ImageExtractor(Protocol):
    def analyze(self, content: bytes, filename: str, media_type: str) -> AnalysisResponse:
        """Return extracted metadata without retaining the supplied image."""

    def compare(
        self,
        analysis_a: AnalysisResponse,
        analysis_b: AnalysisResponse,
    ) -> ComparisonResponse:
        """Compare extracted records without inferring authenticity."""


class ReportGenerator(Protocol):
    def create_pdf(self, analysis: dict[str, Any], privacy_notice: str) -> bytes:
        """Produce a downloadable report without persisting it."""


class ReverseGeocoder(Protocol):
    def lookup(self, latitude: float, longitude: float) -> str:
        """Perform a lookup only when explicitly requested by the caller."""
