from __future__ import annotations

import json
from urllib.parse import parse_qs, urlsplit

import pytest

from app.config import Settings
from app.errors import AppError
from app.services import geocoding
from app.services.geocoding import NominatimReverseGeocoder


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
    def __init__(self, payload: dict[str, object], clock: list[float] | None = None) -> None:
        self.payload = payload
        self.clock = clock
        self.requests = []

    def open(self, request, timeout: float) -> _FakeResponse:
        assert timeout == 5.0
        self.requests.append(request)
        if self.clock is not None:
            self.clock[0] += 0.4
        return _FakeResponse(self.payload)


def test_reverse_geocoder_sends_identifying_user_agent_and_caches(monkeypatch) -> None:
    opener = _FakeOpener(
        {
            "display_name": "Dekwaneh, Lebanon",
            "address": {"city": "Dekwaneh", "country": "Lebanon"},
        }
    )
    monkeypatch.setattr(geocoding, "build_opener", lambda *_args: opener)
    service = NominatimReverseGeocoder(
        Settings(geocoding_enabled=True, nominatim_url="https://geocoder.example.test/reverse")
    )

    first_place = service.lookup(33.85727, 35.57847)
    cached_place = service.lookup(33.857271, 35.578471)

    assert first_place == cached_place == "Dekwaneh, Lebanon"
    assert len(opener.requests) == 1
    request = opener.requests[0]
    assert urlsplit(request.full_url).hostname == "geocoder.example.test"
    assert urlsplit(request.full_url).path == "/reverse"
    assert request.get_header("User-agent").startswith("MetaAnalyze/")
    query = parse_qs(urlsplit(request.full_url).query)
    assert query["lat"] == ["33.85727"]
    assert query["lon"] == ["35.57847"]
    assert query["format"] == ["jsonv2"]


def test_uncached_requests_are_spaced_at_least_one_second(monkeypatch) -> None:
    clock = [0.0]
    sleeps: list[float] = []
    opener = _FakeOpener({"display_name": "Place"}, clock)

    def fake_sleep(seconds: float) -> None:
        sleeps.append(seconds)
        clock[0] += seconds

    monkeypatch.setattr(geocoding.time, "monotonic", lambda: clock[0])
    monkeypatch.setattr(geocoding.time, "sleep", fake_sleep)
    monkeypatch.setattr(geocoding, "build_opener", lambda *_args: opener)
    service = NominatimReverseGeocoder(Settings(geocoding_enabled=True))

    service.lookup(33.85727, 35.57847)
    service.lookup(34.0, 36.0)

    assert len(opener.requests) == 2
    assert sleeps == pytest.approx([0.6])


def test_reverse_geocoder_reports_no_results(monkeypatch) -> None:
    opener = _FakeOpener({"error": "Unable to geocode"})
    monkeypatch.setattr(geocoding, "build_opener", lambda *_args: opener)
    service = NominatimReverseGeocoder(Settings(geocoding_enabled=True))

    with pytest.raises(AppError, match="could not find a named place"):
        service.lookup(0, 0)


def test_reverse_geocoder_returns_locality_and_country(monkeypatch) -> None:
    opener = _FakeOpener(
        {
            "display_name": "350 5th Avenue, New York, United States",
            "address": {"city": "New York", "country": "United States"},
        }
    )
    monkeypatch.setattr(geocoding, "build_opener", lambda *_args: opener)
    service = NominatimReverseGeocoder(Settings(geocoding_enabled=True))

    assert service.lookup(40.7484, -73.9857) == "New York, United States"


def test_reverse_geocoder_requires_feature_to_be_enabled() -> None:
    service = NominatimReverseGeocoder(Settings(geocoding_enabled=False))

    with pytest.raises(AppError, match="lookup is disabled"):
        service.lookup(33.85727, 35.57847)
