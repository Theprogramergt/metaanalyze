# MetaAnalyze

MetaAnalyze inspects image metadata in a React frontend and a stateless FastAPI service. Uploads are processed for the request and are not saved to a database or image archive. Supported photo formats include JPEG, PNG, TIFF, WebP, GIF, BMP, AVIF, HEIC/HEIF, and JPEG 2000.

## Run locally

Start the API from `backend/`:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -e ".[dev]"
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

In another terminal, start the frontend from `frontend/`:

```powershell
npm ci
npm run dev -- --host 0.0.0.0
```

Open the Vite URL shown in the terminal. The development server proxies `/api` requests to `http://127.0.0.1:8000`.

## Deploy with Render

1. Push this repository to GitHub.
2. In Render, choose **New → Blueprint** and connect this repository.
3. Review and apply `render.yaml`. It creates a free Python API and a static frontend; the frontend receives the API URL from Render automatically.
4. Open the `metaanalyze-web` URL from the Render dashboard.

To show place names for images that contain GPS, set `METADATA_GEOCODING_ENABLED=true` for the API service. Lookups use OpenStreetMap's public Nominatim service and require no API key or billing account. The `METADATA_NOMINATIM_URL` setting can point to another compatible service without changing application code. The application caches successful lookups and spaces upstream requests at least one second apart. Keep the API on a single instance because its cache and request limiter are in memory. Lookups are user-initiated only, and the page displays OpenStreetMap attribution. Follow the [Nominatim usage policy](https://operations.osmfoundation.org/policies/nominatim/); its public service is capacity-limited and may restrict access.

WhatsApp may remove EXIF metadata from photos sent as images. To retain capture time and other original metadata, ask the sender to send the photo as a document; metadata removed by the messaging app cannot be reconstructed.

The free API may sleep after inactivity, so its first request can take longer. This MVP does not require a database or persistent disk.

## Verify

```powershell
# Backend tests
cd backend
python -m pytest

# Frontend checks
cd ..\frontend
npm test
npm run build
```
