"""In-memory image validation and metadata extraction."""

from __future__ import annotations

import hashlib
import json
import logging
import math
import shutil
import subprocess
import warnings
from io import BytesIO
from typing import Any

from PIL import ExifTags, Image, UnidentifiedImageError
from pillow_heif import register_heif_opener

from app.api.schemas import (
    AnalysisResponse,
    ComparisonField,
    ComparisonResponse,
    FileSummary,
    GPSFindings,
    TimestampFindings,
)
from app.errors import AppError, ErrorCode

logger = logging.getLogger("metadata_api")
register_heif_opener()

_FORMAT_MIME = {
    "AVIF": "image/avif",
    "BMP": "image/bmp",
    "GIF": "image/gif",
    "JPEG": "image/jpeg",
    "JPEG2000": "image/jp2",
    "HEIF": "image/heif",
    "PNG": "image/png",
    "TIFF": "image/tiff",
    "WEBP": "image/webp",
}
_MIME_FORMAT = {
    "image/avif": "AVIF",
    "image/bmp": "BMP",
    "image/gif": "GIF",
    "image/heic": "HEIF",
    "image/heic-sequence": "HEIF",
    "image/heif": "HEIF",
    "image/heif-sequence": "HEIF",
    "image/jpeg": "JPEG",
    "image/jp2": "JPEG2000",
    "image/jpx": "JPEG2000",
    "image/png": "PNG",
    "image/tiff": "TIFF",
    "image/tif": "TIFF",
    "image/webp": "WEBP",
}
_EXIF_FIELDS = {
    "Make": "camera_make",
    "Model": "camera_model",
    "Software": "software",
    "LensModel": "lens_model",
    "ExposureTime": "exposure_time",
    "FNumber": "f_number",
    "ISOSpeedRatings": "iso",
    "PhotographicSensitivity": "iso",
    "FocalLength": "focal_length",
    "Orientation": "orientation",
}
_TIME_FIELDS = {
    "DateTimeOriginal": "original",
    "DateTimeDigitized": "digitized",
    "DateTime": "modified",
}
_EXIFTOOL_FIELDS = {
    "Make": "camera_make",
    "Model": "camera_model",
    "Software": "software",
    "LensModel": "lens_model",
    "ExposureTime": "exposure_time",
    "FNumber": "f_number",
    "ISO": "iso",
    "FocalLength": "focal_length",
    "Orientation": "orientation",
    "DateTimeOriginal": "original",
    "CreateDate": "digitized",
    "DateTimeDigitized": "digitized",
    "ModifyDate": "modified",
    "DateTime": "modified",
}
_COMPARE_FIELDS = (
    ("Camera make", "camera_make"),
    ("Camera model", "camera_model"),
    ("Software", "software"),
    ("Lens model", "lens_model"),
    ("Captured time", "timestamp:original"),
    ("Digitized time", "timestamp:digitized"),
    ("Modified time", "timestamp:modified"),
    ("Image dimensions", "dimensions"),
    ("GPS coordinates", "gps"),
)


def _safe_value(value: Any) -> Any:
    if isinstance(value, bytes):
        return value.decode("utf-8", errors="replace")
    if isinstance(value, float) and not math.isfinite(value):
        return None
    if isinstance(value, (str, int, float, bool)) or value is None:
        return value
    if isinstance(value, (tuple, list)):
        return [_safe_value(part) for part in value]
    try:
        return float(value)
    except (TypeError, ValueError, OverflowError):
        return str(value)


def _dms_to_degrees(value: Any) -> float | None:
    try:
        degrees, minutes, seconds = value
        return float(degrees) + float(minutes) / 60 + float(seconds) / 3600
    except (TypeError, ValueError, ZeroDivisionError, OverflowError):
        return None


def _extract_gps(exif: Any) -> tuple[float | None, float | None]:
    try:
        raw_gps = exif.get_ifd(ExifTags.IFD.GPSInfo)
    except (AttributeError, KeyError, TypeError, ValueError, OSError):
        return None, None

    gps = {ExifTags.GPSTAGS.get(key, key): value for key, value in raw_gps.items()}
    latitude = _dms_to_degrees(gps.get("GPSLatitude"))
    longitude = _dms_to_degrees(gps.get("GPSLongitude"))
    if latitude is not None and str(gps.get("GPSLatitudeRef", "N")).upper() == "S":
        latitude = -latitude
    if longitude is not None and str(gps.get("GPSLongitudeRef", "E")).upper() == "W":
        longitude = -longitude
    return latitude, longitude


def _exif_values_by_name(exif: Any) -> dict[str | int, Any]:
    values = {
        ExifTags.TAGS.get(tag, tag): _safe_value(value)
        for tag, value in exif.items()
    }
    try:
        nested_exif = exif.get_ifd(ExifTags.IFD.Exif)
    except (AttributeError, KeyError, TypeError, ValueError, OSError):
        return values
    values.update(
        {
            ExifTags.TAGS.get(tag, tag): _safe_value(value)
            for tag, value in nested_exif.items()
        }
    )
    return values


def _run_exiftool(content: bytes) -> dict[str, Any]:
    executable = shutil.which("exiftool")
    if executable is None:
        return {}
    try:
        result = subprocess.run(
            [
                executable,
                "-json",
                "-G1",
                "-n",
                "-GPSLatitude",
                "-GPSLatitudeRef",
                "-GPSLongitude",
                "-GPSLongitudeRef",
                "-",
            ],
            input=content,
            capture_output=True,
            check=False,
            timeout=4,
        )
    except (OSError, subprocess.TimeoutExpired):
        logger.info(
            json.dumps(
                {"event": "optional_exiftool_unavailable"},
                separators=(",", ":"),
            )
        )
        return {}
    if result.returncode != 0:
        return {}
    try:
        rows = json.loads(result.stdout)
    except (UnicodeDecodeError, json.JSONDecodeError):
        return {}
    if not isinstance(rows, list) or not rows or not isinstance(rows[0], dict):
        return {}

    found: dict[str, Any] = {}
    for key, value in rows[0].items():
        normalized_key = key.rsplit(":", 1)[-1]
        gps_target = {
            "GPSLatitude": "__gps_latitude",
            "GPSLatitudeRef": "__gps_latitude_ref",
            "GPSLongitude": "__gps_longitude",
            "GPSLongitudeRef": "__gps_longitude_ref",
        }.get(normalized_key)
        if gps_target and value is not None and value != "":
            found[gps_target] = _safe_value(value)
            continue
        target = _EXIFTOOL_FIELDS.get(normalized_key)
        if target and value is not None and value != "":
            found[target] = _safe_value(value)
    return found


def _signed_coordinate(value: Any, reference: Any, negative_reference: str) -> float | None:
    try:
        coordinate = float(value)
    except (TypeError, ValueError, OverflowError):
        return None
    if not math.isfinite(coordinate):
        return None
    if str(reference).upper() == negative_reference:
        return -abs(coordinate)
    return abs(coordinate)


def _timestamp_inconsistencies(timestamps: dict[str, str | None]) -> list[str]:
    values = {value.strip() for value in timestamps.values() if value and value.strip()}
    if len(values) > 1:
        return ["EXIF timestamps disagree; this is an indicator only."]
    return []


class MetadataImageService:
    """Extract supported image metadata without writing image bytes to disk."""

    def analyze(self, content: bytes, filename: str, media_type: str) -> AnalysisResponse:
        if not content:
            raise AppError(400, ErrorCode.BAD_REQUEST, "The uploaded image is empty.")

        try:
            with warnings.catch_warnings():
                warnings.simplefilter("error", Image.DecompressionBombWarning)
                with Image.open(BytesIO(content)) as probe:
                    image_format = probe.format
                    probe.verify()
                with Image.open(BytesIO(content)) as image:
                    width, height = image.size
                    exif = image.getexif()
                    exif_by_name = _exif_values_by_name(exif)
                    gps_latitude, gps_longitude = _extract_gps(exif)
        except Image.DecompressionBombError:
            raise AppError(400, ErrorCode.BAD_REQUEST, "The image dimensions exceed the safe processing limit.") from None
        except (Image.DecompressionBombWarning, UnidentifiedImageError, OSError, ValueError):
            raise AppError(400, ErrorCode.BAD_REQUEST, "The uploaded content is not a valid supported image.") from None

        if image_format not in _FORMAT_MIME:
            raise AppError(
                415,
                ErrorCode.UNSUPPORTED_MEDIA_TYPE,
                "This image format is not supported. Use JPEG, PNG, TIFF, WebP, GIF, BMP, AVIF, HEIC/HEIF, or JPEG 2000.",
            )
        declared_type = media_type.split(";", 1)[0].strip().lower()
        if (
            declared_type
            and declared_type != "application/octet-stream"
            and declared_type not in _MIME_FORMAT
            and not declared_type.startswith("image/")
        ):
            raise AppError(
                415,
                ErrorCode.UNSUPPORTED_MEDIA_TYPE,
                "The uploaded media type is not supported.",
            )
        if declared_type in _MIME_FORMAT and _MIME_FORMAT[declared_type] != image_format:
            raise AppError(
                400,
                ErrorCode.BAD_REQUEST,
                "The declared media type does not match the image content.",
            )

        metadata: dict[str, Any] = {}
        timestamps: dict[str, str | None] = {field: None for field in _TIME_FIELDS.values()}
        for tag_name, metadata_name in _EXIF_FIELDS.items():
            value = exif_by_name.get(tag_name)
            if value is not None:
                metadata[metadata_name] = value
        for tag_name, timestamp_name in _TIME_FIELDS.items():
            value = exif_by_name.get(tag_name)
            if isinstance(value, str) and value:
                timestamps[timestamp_name] = value

        # ExifTool is an optional enrichment path; it also receives bytes on stdin only.
        exiftool_values = _run_exiftool(content)
        for key, value in exiftool_values.items():
            if key in timestamps:
                timestamps[key] = timestamps[key] or str(value)
            elif key == "__gps_latitude":
                gps_latitude = gps_latitude if gps_latitude is not None else _signed_coordinate(
                    value, exiftool_values.get("__gps_latitude_ref"), "S"
                )
            elif key == "__gps_longitude":
                gps_longitude = gps_longitude if gps_longitude is not None else _signed_coordinate(
                    value, exiftool_values.get("__gps_longitude_ref"), "W"
                )
            elif key.endswith("_ref"):
                continue
            else:
                metadata.setdefault(key, value)

        if gps_latitude is not None and not -90 <= gps_latitude <= 90:
            gps_latitude = None
        if gps_longitude is not None and not -180 <= gps_longitude <= 180:
            gps_longitude = None

        timestamp_flags = _timestamp_inconsistencies(timestamps)
        missing: list[str] = []
        for key, label in (
            ("camera_make", "Camera make"),
            ("camera_model", "Camera model"),
        ):
            if not metadata.get(key):
                missing.append(label)
        if not timestamps["original"]:
            missing.append("Captured time")
        if gps_latitude is None or gps_longitude is None:
            missing.append("GPS coordinates")

        clean_name = _safe_filename(filename)
        return AnalysisResponse(
            file=FileSummary(
                name=clean_name,
                size_bytes=len(content),
                media_type=_FORMAT_MIME[image_format],
                format=image_format,
                width=width,
                height=height,
            ),
            hash=hashlib.sha256(content).hexdigest(),
            metadata=metadata,
            timestamps=TimestampFindings(
                original=timestamps["original"],
                digitized=timestamps["digitized"],
                modified=timestamps["modified"],
                inconsistencies=timestamp_flags,
            ),
            gps=GPSFindings(
                present=gps_latitude is not None and gps_longitude is not None,
                latitude=gps_latitude,
                longitude=gps_longitude,
            ),
            missing=missing,
            flags=timestamp_flags,
        )

    def compare(
        self,
        analysis_a: AnalysisResponse,
        analysis_b: AnalysisResponse,
    ) -> ComparisonResponse:
        fields: list[ComparisonField] = []
        matches: list[str] = []
        differences: list[str] = []
        unavailable: list[str] = []
        for label, key in _COMPARE_FIELDS:
            value_a = _comparison_value(analysis_a, key)
            value_b = _comparison_value(analysis_b, key)
            if value_a is None or value_b is None:
                result = "unavailable"
                unavailable.append(label)
            elif _equivalent(value_a, value_b):
                result = "match"
                matches.append(label)
            else:
                result = "different"
                differences.append(label)
            fields.append(
                ComparisonField(
                    field=label,
                    value_a=value_a,
                    value_b=value_b,
                    result=result,
                )
            )
        return ComparisonResponse(
            fields=fields,
            matches=matches,
            differences=differences,
            unavailable=unavailable,
        )


def _safe_filename(filename: str) -> str:
    name = filename.replace("\\", "/").rsplit("/", 1)[-1]
    name = "".join(character for character in name if character.isprintable() and character not in "\r\n")
    return (name[:255] or "upload")


def _comparison_value(analysis: AnalysisResponse, key: str) -> Any:
    if key.startswith("timestamp:"):
        return getattr(analysis.timestamps, key.split(":", 1)[1])
    if key == "dimensions":
        if analysis.file.width is None or analysis.file.height is None:
            return None
        return f"{analysis.file.width} × {analysis.file.height}"
    if key == "gps":
        if not analysis.gps.present:
            return None
        return [analysis.gps.latitude, analysis.gps.longitude]
    return analysis.metadata.get(key)


def _equivalent(value_a: Any, value_b: Any) -> bool:
    if isinstance(value_a, str) and isinstance(value_b, str):
        return value_a.strip().casefold() == value_b.strip().casefold()
    return value_a == value_b
