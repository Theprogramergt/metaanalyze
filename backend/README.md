# Metadata Extractor API

The API processes uploaded image bytes in memory and does not retain files, reports, or extracted results. JPEG, PNG, and TIFF uploads are capped at 25 MiB per file by default; `METADATA_MAX_UPLOAD_BYTES` can lower that limit. Tracing, metrics, and telemetry are disabled. Structured logs contain only safe operational errors, never image contents or metadata. Optional ExifTool enrichment is used only when `exiftool` is installed.

Place-name lookup uses Google Maps Geocoding API. Configure `METADATA_GEOCODING_ENABLED=true` and `METADATA_GOOGLE_MAPS_API_KEY` to enable `/api/geocode`. Restrict the key to the Geocoding API and keep it in the server environment, never in frontend code. The route has a bounded timeout and runs only after a user explicitly requests a lookup; image analysis never makes a geocoding request.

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
