"""Opt-in reverse geocoding through OpenStreetMap's public Nominatim service."""

from __future__ import annotations

import json
import logging
import threading
import time
from collections import OrderedDict
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import HTTPRedirectHandler, Request, build_opener

from app.config import Settings
from app.errors import AppError, ErrorCode

logger = logging.getLogger("metadata_api")
_USER_AGENT = "MetaAnalyze/1.0 (+https://github.com/Theprogramergt/metaanalyze)"
_CACHE_TTL_SECONDS = 24 * 60 * 60
_CACHE_MAX_ENTRIES = 512
_MIN_REQUEST_INTERVAL_SECONDS = 1.0
_MAX_RESPONSE_BYTES = 128 * 1024


class NominatimReverseGeocoder:
    def __init__(self, config: Settings) -> None:
        self._config = config
        self._lock = threading.Lock()
        self._cache: OrderedDict[tuple[float, float], tuple[float, str]] = OrderedDict()
        self._last_request_at: float | None = None

    def lookup(self, latitude: float, longitude: float) -> str:
        if not self._config.geocoding_enabled:
            raise AppError(
                403,
                ErrorCode.FORBIDDEN,
                "OpenStreetMap place-name lookup is disabled.",
            )

        cache_key = (round(latitude, 5), round(longitude, 5))
        with self._lock:
            now = time.monotonic()
            cached = self._cache.get(cache_key)
            if cached is not None:
                cached_at, display_name = cached
                if now - cached_at < _CACHE_TTL_SECONDS:
                    self._cache.move_to_end(cache_key)
                    return display_name
                del self._cache[cache_key]

            if self._last_request_at is not None:
                wait_seconds = _MIN_REQUEST_INTERVAL_SECONDS - (
                    now - self._last_request_at
                )
                if wait_seconds > 0:
                    time.sleep(wait_seconds)

            self._last_request_at = time.monotonic()
            display_name = self._request(latitude, longitude)
            self._cache[cache_key] = (time.monotonic(), display_name)
            self._cache.move_to_end(cache_key)
            if len(self._cache) > _CACHE_MAX_ENTRIES:
                self._cache.popitem(last=False)
            return display_name

    def _request(self, latitude: float, longitude: float) -> str:
        query = urlencode(
            {
                "lat": latitude,
                "lon": longitude,
                "format": "jsonv2",
                "addressdetails": 1,
                "accept-language": "en",
            }
        )
        request = Request(
            f"{self._config.nominatim_url}?{query}",
            headers={
                "Accept": "application/json",
                "User-Agent": _USER_AGENT,
            },
        )
        try:
            opener = build_opener(_NoRedirect())
            with opener.open(
                request,
                timeout=self._config.geocoding_timeout_seconds,
            ) as response:
                body = response.read(_MAX_RESPONSE_BYTES + 1)
            if len(body) > _MAX_RESPONSE_BYTES:
                raise ValueError("provider response too large")
            payload = json.loads(body)
            if not isinstance(payload, dict):
                raise ValueError("invalid Nominatim response")
            if payload.get("error"):
                raise AppError(
                    404,
                    ErrorCode.NOT_FOUND,
                    "OpenStreetMap could not find a named place for these coordinates.",
                )
            address = payload.get("address")
            if isinstance(address, dict):
                locality = next(
                    (
                        address.get(key)
                        for key in (
                            "city",
                            "town",
                            "village",
                            "municipality",
                            "hamlet",
                            "suburb",
                            "county",
                        )
                        if isinstance(address.get(key), str) and address[key].strip()
                    ),
                    None,
                )
                country = address.get("country")
                if isinstance(locality, str) and isinstance(country, str) and country:
                    return f"{locality}, {country}"[:2000]

            display_name = payload.get("display_name")
            if not isinstance(display_name, str) or not display_name.strip():
                raise ValueError("Nominatim response missing display name")
            return display_name[:2000]
        except AppError:
            raise
        except HTTPError as error:
            logger.warning(
                json.dumps(
                    {
                        "event": "nominatim_reverse_geocoding_failed",
                        "status": error.code,
                    },
                    separators=(",", ":"),
                )
            )
            raise AppError(
                502,
                ErrorCode.UPSTREAM_ERROR,
                "OpenStreetMap could not complete the place-name lookup. Please try again later.",
            ) from None
        except (URLError, TimeoutError, OSError, ValueError, json.JSONDecodeError):
            raise AppError(
                502,
                ErrorCode.UPSTREAM_ERROR,
                "OpenStreetMap could not complete the place-name lookup. Please try again later.",
            ) from None


class _NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, request, response, code, message, headers, new_url):
        return None
