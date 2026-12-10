# Metadata Extractor API

The API processes uploaded image bytes in memory and does not retain files, reports, or extracted results. JPEG, PNG, and TIFF uploads are capped at 25 MiB per file by default; `METADATA_MAX_UPLOAD_BYTES` can lower that limit. Tracing, metrics, and telemetry are disabled. Structured logs contain only safe operational errors, never image contents or metadata. Optional ExifTool enrichment is used only when `exiftool` is installed.

Reverse geocoding is disabled by default. To enable the explicit `/api/geocode` route, configure both `METADATA_GEOCODING_ENABLED=true` and `METADATA_GEOCODING_ENDPOINT` to a trusted HTTPS provider endpoint. HTTP is allowed only for localhost development endpoints. The route has a bounded timeout and does not run during image analysis.

Install and run from the `backend` directory:

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -e ".[dev]"
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

The exact backend run command after installation is:

```powershell
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

OpenAPI JSON is available at `/openapi.json`; local Vite origins on port 5173 are allowed by default. Run the tests with `.\.venv\Scripts\python.exe -m pytest`.
