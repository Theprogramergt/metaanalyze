"""Explicit, opt-in reverse geocoding with bounded upstream I/O."""

from __future__ import annotations

import json
import logging
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import HTTPRedirectHandler, Request, build_opener

from app.config import Settings
from app.errors import AppError, ErrorCode

logger = logging.getLogger("metadata_api")
_GOOGLE_GEOCODING_URL = "https://maps.googleapis.com/maps/api/geocode/json"


class GoogleMapsReverseGeocoder:
    def __init__(self, config: Settings) -> None:
        self._config = config

    def lookup(self, latitude: float, longitude: float) -> str:
        api_key = self._config.google_maps_api_key
        if not self._config.has_google_maps_api_key or api_key is None:
            raise AppError(
                503,
                ErrorCode.UPSTREAM_ERROR,
                "Google Maps lookup is not configured. Add the API key in the Render dashboard.",
            )
        query = urlencode(
            {
                "latlng": f"{latitude},{longitude}",
                "key": api_key.get_secret_value().strip(),
                "language": "en",
            }
        )
        request = Request(
            f"{_GOOGLE_GEOCODING_URL}?{query}",
            headers={"Accept": "application/json"},
        )
        try:
            opener = build_opener(_NoRedirect())
            with opener.open(request, timeout=self._config.geocoding_timeout_seconds) as response:
                body = response.read(128 * 1024 + 1)
            if len(body) > 128 * 1024:
                raise ValueError("provider response too large")
            payload = json.loads(body)
            if not isinstance(payload, dict):
                raise ValueError("invalid Google Maps response")
            status = payload.get("status")
            if status == "ZERO_RESULTS":
                raise AppError(
                    404,
                    ErrorCode.NOT_FOUND,
                    "Google Maps could not find a named place for these coordinates.",
                )
            if status != "OK":
                logger.warning(
                    json.dumps(
                        {"event": "google_maps_geocoding_failed", "status": str(status)[:64]},
                        separators=(",", ":"),
                    )
                )
                raise AppError(
                    502,
                    ErrorCode.UPSTREAM_ERROR,
                    "Google Maps could not look up this location. Check the API key, Geocoding API access, and billing.",
                )
            results = payload.get("results")
            if not isinstance(results, list) or not results:
                raise ValueError("Google Maps response missing results")
            address = results[0].get("formatted_address") if isinstance(results[0], dict) else None
            if not isinstance(address, str) or not address:
                raise ValueError("Google Maps response missing formatted address")
            return address[:2000]
        except AppError:
            raise
        except (HTTPError, URLError, TimeoutError, OSError, ValueError, json.JSONDecodeError):
            raise AppError(
                502,
                ErrorCode.UPSTREAM_ERROR,
                "Google Maps could not complete the location lookup.",
            ) from None


class _NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, request, response, code, message, headers, new_url):
        return None
