# Metadata Extractor API

The API processes uploaded image bytes in memory and does not retain files, reports, or extracted results. JPEG, PNG, and TIFF uploads are capped at 25 MiB per file by default; `METADATA_MAX_UPLOAD_BYTES` can lower that limit. Tracing, metrics, and telemetry are disabled. Structured logs contain only safe operational errors, never image contents or metadata. Optional ExifTool enrichment is used only when `exiftool` is installed.

Place-name lookup uses OpenStreetMap's public Nominatim service. Configure `METADATA_GEOCODING_ENABLED=true` to enable `/api/geocode`; no API key or billing account is required. `METADATA_NOMINATIM_URL` can switch to another compatible service without a software update. The server identifies itself, caches successful lookups, and spaces upstream requests at least one second apart. Keep a single API instance because the cache and request limiter are process-local. Lookups happen only after a user explicitly requests them; image analysis never makes a geocoding request. Follow the [Nominatim usage policy](https://operations.osmfoundation.org/policies/nominatim/), including its moderate-use limit and attribution requirements.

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
