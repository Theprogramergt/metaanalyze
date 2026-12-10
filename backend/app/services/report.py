"""Small in-memory PDF report renderer."""

from __future__ import annotations

import json
import textwrap
from typing import Any


class PdfReportService:
    def create_pdf(self, analysis: dict[str, Any], privacy_notice: str) -> bytes:
        title = _plain_text(analysis.get("title") or "Image metadata investigation")
        lines = [title, ""]
        for key, value in analysis.items():
            if key == "title":
                continue
            lines.extend(_format_entry(str(key), value))
        lines.extend(["", f"Privacy notice: {privacy_notice}"])
        wrapped = [
            part
            for line in lines
            for part in (textwrap.wrap(line, width=92) or [""])
        ]
        pages = [wrapped[index : index + 48] for index in range(0, len(wrapped), 48)] or [[]]
        return _build_pdf(pages)


def _format_entry(key: str, value: Any) -> list[str]:
    if isinstance(value, list):
        if value and all(isinstance(item, dict) for item in value):
            output = [f"{key}:"]
            for item in value:
                details = " | ".join(
                    f"{_plain_text(name)}: {_json_text(detail)}" for name, detail in item.items()
                )
                output.append(f"  {details}")
            return output
        value_text = ", ".join(_json_text(item) for item in value)
    elif isinstance(value, dict):
        value_text = _json_text(value)
    else:
        value_text = _json_text(value)
    return [f"{key}: {value_text}"]


def _json_text(value: Any) -> str:
    if isinstance(value, str):
        return _plain_text(value[:4000])
    return _plain_text(json.dumps(value, ensure_ascii=True, default=str)[:4000])


def _plain_text(value: Any) -> str:
    return str(value).encode("ascii", errors="replace").decode("ascii")


def _pdf_literal(value: str) -> str:
    return value.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")


def _build_pdf(pages: list[list[str]]) -> bytes:
    page_count = len(pages)
    font_id = 3 + page_count * 2
    objects: list[bytes] = []
    kids = " ".join(f"{3 + index * 2} 0 R" for index in range(page_count))
    objects.append(b"<< /Type /Catalog /Pages 2 0 R >>")
    objects.append(f"<< /Type /Pages /Kids [{kids}] /Count {page_count} >>".encode("ascii"))

    for index, lines in enumerate(pages):
        page_id = 3 + index * 2
        stream_id = page_id + 1
        text_commands = ["BT", "/F1 10 Tf", "50 760 Td"]
        for line_index, line in enumerate(lines):
            if line_index:
                text_commands.append("0 -14 Td")
            text_commands.append(f"({_pdf_literal(line)}) Tj")
        text_commands.append("ET")
        stream = "\n".join(text_commands).encode("ascii")
        objects.append(
            (
                f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] "
                f"/Resources << /Font << /F1 {font_id} 0 R >> >> /Contents {stream_id} 0 R >>"
            ).encode("ascii")
        )
        objects.append(
            b"<< /Length "
            + str(len(stream)).encode("ascii")
            + b" >>\nstream\n"
            + stream
            + b"\nendstream"
        )
    objects.append(b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>")

    document = bytearray(b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n")
    offsets = [0]
    for object_id, body in enumerate(objects, start=1):
        offsets.append(len(document))
        document.extend(f"{object_id} 0 obj\n".encode("ascii"))
        document.extend(body)
        document.extend(b"\nendobj\n")
    xref_offset = len(document)
    document.extend(f"xref\n0 {len(objects) + 1}\n".encode("ascii"))
    document.extend(b"0000000000 65535 f \n")
    for offset in offsets[1:]:
        document.extend(f"{offset:010d} 00000 n \n".encode("ascii"))
    document.extend(
        f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\n"
        f"startxref\n{xref_offset}\n%%EOF\n".encode("ascii")
    )
    return bytes(document)
