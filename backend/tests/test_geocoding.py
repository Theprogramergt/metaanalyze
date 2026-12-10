from __future__ import annotations

import json
from urllib.parse import parse_qs, urlsplit

import pytest
from pydantic import SecretStr

from app.config import Settings
from app.errors import AppError
from app.services import geocoding
from app.services.geocoding import GoogleMapsReverseGeocoder


class _FakeResponse:
    def __init__(self, payload: dict[str, object]) -> None:
        self._body = json.dumps(payload).encode()

    def __enter__(self) -> _FakeResponse:
        return self

    def __exit__(self, *args: object) -> None:
        return None

    def read(self, size: int = -1) -> bytes:
        return self._body[:size]


class _FakeOpener:
    def __init__(self, payload: dict[str, object]) -> None:
        self.payload = payload
        self.request_url: str | None = None

    def open(self, request, timeout: float) -> _FakeResponse:
        self.request_url = request.full_url
        assert timeout == 5.0
        return _FakeResponse(self.payload)


def test_reverse_geocoder_requests_google_only_when_called(monkeypatch) -> None:
    opener = _FakeOpener(
        {
            "status": "OK",
            "results": [{"formatted_address": "Dekwaneh, Lebanon"}],
        }
    )
    monkeypatch.setattr(geocoding, "build_opener", lambda *_args: opener)
    service = GoogleMapsReverseGeocoder(
        Settings(geocoding_enabled=True, google_maps_api_key=SecretStr("test-key"))
    )

    place = service.lookup(33.85727, 35.57847)

    assert place == "Dekwaneh, Lebanon"
    assert opener.request_url is not None
    query = parse_qs(urlsplit(opener.request_url).query)
    assert urlsplit(opener.request_url).hostname == "maps.googleapis.com"
    assert query["latlng"] == ["33.85727,35.57847"]
    assert query["key"] == ["test-key"]
    assert query["language"] == ["en"]


def test_reverse_geocoder_reports_google_zero_results(monkeypatch) -> None:
    opener = _FakeOpener({"status": "ZERO_RESULTS", "results": []})
    monkeypatch.setattr(geocoding, "build_opener", lambda *_args: opener)
    service = GoogleMapsReverseGeocoder(
        Settings(geocoding_enabled=True, google_maps_api_key=SecretStr("test-key"))
    )

    with pytest.raises(AppError, match="could not find a named place"):
        service.lookup(0, 0)


def test_reverse_geocoder_requires_api_key() -> None:
    service = GoogleMapsReverseGeocoder(Settings(geocoding_enabled=True))

    with pytest.raises(AppError, match="Add the API key in the Render dashboard"):
        service.lookup(33.85727, 35.57847)


def test_reverse_geocoder_rejects_empty_api_key() -> None:
    service = GoogleMapsReverseGeocoder(
        Settings(geocoding_enabled=True, google_maps_api_key=SecretStr(" "))
    )

    with pytest.raises(AppError, match="Add the API key in the Render dashboard"):
        service.lookup(33.85727, 35.57847)
