# MetaAnalyze

MetaAnalyze inspects image metadata in a React frontend and a stateless FastAPI service. Uploads are processed for the request and are not saved to a database or image archive.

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

To show place names for images that contain GPS, enable the Google Maps Geocoding API in a Google Cloud project, enable billing, and create an API key restricted to the Geocoding API. Set a usage quota to control costs. During Blueprint sync, provide that key for `METADATA_GOOGLE_MAPS_API_KEY`; keep it in Render and never add it to source code. Google Maps receives coordinates only after a user opts in and requests a lookup. Google Maps Platform usage and billing terms apply.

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
