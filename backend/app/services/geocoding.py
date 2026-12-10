"""Explicit, opt-in reverse geocoding with bounded upstream I/O."""

from __future__ import annotations

import json
from urllib.error import HTTPError, URLError
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener

from app.config import Settings
from app.errors import AppError, ErrorCode


class ConfiguredReverseGeocoder:
    def __init__(self, config: Settings) -> None:
        self._config = config

    def lookup(self, latitude: float, longitude: float) -> str:
        endpoint = self._config.geocoding_endpoint
        if not endpoint:
            raise AppError(
                502,
                ErrorCode.UPSTREAM_ERROR,
                "Reverse geocoding is not configured.",
            )
        parsed = urlsplit(endpoint)
        if not _safe_endpoint(parsed):
            raise AppError(
                502,
                ErrorCode.UPSTREAM_ERROR,
                "The configured reverse-geocoding provider is unavailable.",
            )

        query = dict(parse_qsl(parsed.query, keep_blank_values=True))
        query.update(
            {
                "lat": str(latitude),
                "lon": str(longitude),
                "format": "jsonv2",
            }
        )
        url = urlunsplit((parsed.scheme, parsed.netloc, parsed.path, urlencode(query), ""))
        request = Request(
            url,
            headers={
                "Accept": "application/json",
                "User-Agent": "MetadataExtractor/1.0 (explicit user-requested lookup)",
            },
        )
        try:
            opener = build_opener(_NoRedirect())
            with opener.open(request, timeout=self._config.geocoding_timeout_seconds) as response:
                body = response.read(128 * 1024 + 1)
            if len(body) > 128 * 1024:
                raise ValueError("provider response too large")
            payload = json.loads(body)
            if not isinstance(payload, dict) or not isinstance(payload.get("display_name"), str):
                raise ValueError("provider response missing display_name")
            return payload["display_name"][:2000]
        except (HTTPError, URLError, TimeoutError, OSError, ValueError, json.JSONDecodeError):
            raise AppError(
                502,
                ErrorCode.UPSTREAM_ERROR,
                "The reverse-geocoding provider could not complete the lookup.",
            ) from None


def _safe_endpoint(parsed: object) -> bool:
    scheme = getattr(parsed, "scheme", "")
    hostname = (getattr(parsed, "hostname", None) or "").lower()
    if (
        getattr(parsed, "username", None)
        or getattr(parsed, "password", None)
        or getattr(parsed, "fragment", "")
    ):
        return False
    if scheme == "https":
        return bool(hostname)
    if scheme == "http":
        return hostname in {"localhost", "127.0.0.1", "::1"}
    return False


class _NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, request, response, code, message, headers, new_url):
        return None
