from __future__ import annotations

import hashlib
from io import BytesIO

from fastapi.testclient import TestClient
from PIL import ExifTags, Image
from pydantic import SecretStr, ValidationError
import pytest

from app.config import Settings, settings
from app.main import app

client = TestClient(app)


def _png_bytes() -> bytes:
    output = BytesIO()
    Image.new("RGB", (3, 2), color=(12, 34, 56)).save(output, format="PNG")
    return output.getvalue()


def _jpeg_with_nested_capture_time() -> bytes:
    exif = Image.Exif()
    exif[ExifTags.IFD.Exif] = {
        ExifTags.Base.DateTimeOriginal: "2026:12:10 14:32:21",
        ExifTags.Base.DateTimeDigitized: "2026:12:10 14:32:21",
    }
    output = BytesIO()
    Image.new("RGB", (3, 2), color=(12, 34, 56)).save(
        output,
        format="JPEG",
        exif=exif,
    )
    return output.getvalue()


def test_health_and_openapi_expose_api_contracts() -> None:
    health = client.get("/api/health")
    assert health.status_code == 200
    assert health.json()["status"] == "healthy"
    assert health.json()["services"]["sha256"] is True

    openapi = client.get("/openapi.json").json()
    assert set(("/api/health", "/api/analyze", "/api/compare", "/api/report", "/api/geocode")) <= set(
        openapi["paths"]
    )


def test_local_frontend_origin_is_allowed() -> None:
    response = client.options(
        "/api/analyze",
        headers={
            "Origin": "http://localhost:5173",
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "content-type",
        },
    )
    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == "http://localhost:5173"


def test_upload_limit_is_configurable_but_never_exceeds_25_mib() -> None:
    assert Settings(max_upload_bytes=1024).max_upload_bytes == 1024
    with pytest.raises(ValidationError):
        Settings(max_upload_bytes=25 * 1024 * 1024 + 1)


def test_analyze_extracts_dimensions_and_sha256_without_retaining_upload() -> None:
    response = client.post(
        "/api/analyze",
        files={"file": ("sample.png", _png_bytes(), "image/png")},
    )
    assert response.status_code == 200
    result = response.json()
    assert result["file"]["width"] == 3
    assert result["file"]["height"] == 2
    assert result["hash"] == hashlib.sha256(_png_bytes()).hexdigest()
    assert "GPS coordinates" in result["missing"]
    assert result["gps"]["present"] is False


def test_analyze_reads_capture_time_from_nested_exif_ifd() -> None:
    response = client.post(
        "/api/analyze",
        files={"file": ("iphone-photo.jpg", _jpeg_with_nested_capture_time(), "image/jpeg")},
    )

    assert response.status_code == 200
    result = response.json()
    assert result["timestamps"]["original"] == "2026:12:10 14:32:21"
    assert result["timestamps"]["digitized"] == "2026:12:10 14:32:21"
    assert "Captured time" not in result["missing"]


def test_upload_content_type_must_match_image() -> None:
    response = client.post(
        "/api/analyze",
        files={"file": ("sample.png", _png_bytes(), "image/jpeg")},
    )
    assert response.status_code == 400
    assert response.json()["error"]["code"] == "BAD_REQUEST"


def test_upload_size_limit_returns_standard_error_envelope(monkeypatch) -> None:
    monkeypatch.setattr(settings, "max_upload_bytes", 8)
    response = client.post(
        "/api/analyze",
        files={"file": ("sample.png", _png_bytes(), "image/png")},
    )
    assert response.status_code == 413
    assert response.json()["error"]["code"] == "PAYLOAD_TOO_LARGE"


def test_compare_returns_match_and_missing_field_groups() -> None:
    content = _png_bytes()
    response = client.post(
        "/api/compare",
        files={
            "file_a": ("a.png", content, "image/png"),
            "file_b": ("b.png", content, "image/png"),
        },
    )
    assert response.status_code == 200
    results = {field["field"]: field["result"] for field in response.json()["fields"]}
    assert results["Image dimensions"] == "match"
    assert results["GPS coordinates"] == "unavailable"


def test_report_accepts_frontend_contract_and_returns_pdf() -> None:
    response = client.post(
        "/api/report",
        json={
            "title": "Metadata report",
            "fileName": "sample.png",
            "findings": [
                {
                    "label": "Dimensions",
                    "value": "3 × 2",
                    "evidence": "Image header",
                    "status": "verified",
                }
            ],
            "privacyNotice": "Temporary processing only.",
        },
    )
    assert response.status_code == 200
    assert response.headers["content-type"] == "application/pdf"
    assert response.content.startswith(b"%PDF-1.4")
    assert response.content.rstrip().endswith(b"%%EOF")


def test_report_accepts_approved_plan_contract() -> None:
    response = client.post(
        "/api/report",
        json={
            "analysis": {"file": {"name": "sample.png"}, "hash": "a" * 64},
            "privacy_notice": "Temporary processing only.",
        },
    )
    assert response.status_code == 200
    assert response.headers["content-type"] == "application/pdf"


def test_geocode_is_disabled_without_making_upstream_request(monkeypatch) -> None:
    monkeypatch.setattr(settings, "geocoding_enabled", False)

    def unexpected_lookup(latitude: float, longitude: float) -> str:
        raise AssertionError("disabled route must not call the geocoder")

    from app.api import routes

    monkeypatch.setattr(routes.reverse_geocoder, "lookup", unexpected_lookup)
    response = client.post("/api/geocode", json={"latitude": 51.5, "longitude": -0.1})
    assert response.status_code == 403
    assert response.json()["error"]["code"] == "FORBIDDEN"


def test_geocode_requires_google_maps_api_key(monkeypatch) -> None:
    monkeypatch.setattr(settings, "geocoding_enabled", True)
    monkeypatch.setattr(settings, "google_maps_api_key", None)
    response = client.post("/api/geocode", json={"latitude": 33.85, "longitude": 35.57})

    assert response.status_code == 503
    assert "API key in the Render dashboard" in response.json()["error"]["message"]


def test_geocode_returns_place_name_after_explicit_request(monkeypatch) -> None:
    monkeypatch.setattr(settings, "geocoding_enabled", True)
    monkeypatch.setattr(settings, "google_maps_api_key", SecretStr("test-key"))
    from app.api import routes

    def fake_lookup(latitude: float, longitude: float) -> str:
        assert latitude == 33.85
        assert longitude == 35.57
        return "Dekwaneh, Lebanon"

    monkeypatch.setattr(routes.reverse_geocoder, "lookup", fake_lookup)
    response = client.post("/api/geocode", json={"latitude": 33.85, "longitude": 35.57})

    assert response.status_code == 200
    assert response.json()["display_name"] == "Dekwaneh, Lebanon"
    assert "Google Maps" in response.json()["provider_notice"]


def test_invalid_geocode_coordinates_use_validation_envelope() -> None:
    response = client.post("/api/geocode", json={"latitude": 91, "longitude": 0})
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"
    assert all("input" not in detail for detail in response.json()["error"]["details"])
