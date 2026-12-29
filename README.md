<div align="center">
  <img src="assets/Simhastha%20logo.png" alt="Ujjain Simhastha 2028 Logo" width="120" />
  <h1>Ujjain Simhastha 2028</h1>
  <p><strong>Crowd Management &amp; Offline Pilgrim Safety System</strong></p>
  <p>
    Mobile-first offline Progressive Web App (PWA) &bull; Authenticated Admin Command Center &bull; Flask + SQLAlchemy REST API
  </p>
</div>

---

## Overview

A full-stack civic safety web application designed for **Ujjain Simhastha 2028** to help pilgrims navigate ghats safely during peak gatherings — even when cellular networks drop — while giving authorities a secure dashboard to monitor crowd density, coordinate volunteers, manage sanitation and parking, track consented Lost &amp; Found reports, and publish Shipra River alerts.

---

## Key Features

### Pilgrim Offline PWA (`/`)
- **Live Crowd Monitoring:** Color-coded status cards (`Green < 70%`, `Yellow 70–90%`, `Red > 90%`) for **Ram Ghat, Triveni Ghat, Dutt Akhada, Narsing Ghat, and Mahakal Lok**, auto-refreshing every 15s when online.
- **High-Crowd Alert Banner:** Automatically warns on `Red` zones and suggests the nearest `Green` alternative using Haversine distance.
- **Offline-First Resilience:** Service Worker (`sw.js`) caches the app shell, bundled Leaflet library, and API `GET` responses, backed by IndexedDB (`SimhasthaOfflineDB`). Detects cached fallback responses via `X-From-SW-Cache: 1` and displays **Offline Mode** + `Last synced` timestamp.
- **Interactive Offline Map:** Locally bundled **Leaflet.js 1.9.4** (no CDN dependency) with filterable pins for zones, sanitation/water/medical points, and parking, plus a stylized Shipra River vector corridor & canvas grid fallback for offline use.
- **Multi-Language Support:** Instant UI toggle across **English, Hindi (हिन्दी), Marathi (मराठी), and Gujarati (ગુજરાતી)** persisted in `localStorage`.
- **Emergency SOS:** Large SOS button reads GPS coordinates (graceful fallback if denied/unavailable) to prefill an offline `sms:` emergency alert, plus `tel:` helplines (`112`, `108`, and a clearly labeled Demo Mela Control Room placeholder).
- **Services & Lost & Found:** Filterable sanitation/water/medical list, live satellite parking availability, Shipra River Safety strip, and a Lost &amp; Found form requiring explicit consent (`consent_given = true`).

### Admin Command & Control Portal (`/admin`)
- **Secure Auth:** Login via `POST /api/auth/login` (Werkzeug password hashing), signed timed Bearer token stored only in `sessionStorage`, verified on load via `GET /api/auth/me`, with graceful `401`/`403` auto-logout.
- **CCTV / Crowd Simulation Sliders:** Adjust any zone's crowd count (`0` to `max_capacity`) via `POST /api/admin/simulate-crowd` without exposing `CCTV_API_KEY` in browser JavaScript.
- **Operational Controls:** Manage **Shipra River Alerts**, toggle **Lost &amp; Found** reports (`Missing`/`Found`), update **Sanitation/Water/Medical** readiness, update **Parking Slots** (auto-recalculated status), and **Add/Update/Remove Volunteers**.
- **Network-Only SW Safety:** `sw.js` never caches non-`GET` mutations, `Authorization`-bearing requests, `/api/auth/*`, or `/api/admin/*`.

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Backend** | Python (`3.11+`, verified on `3.15.3`), Flask `3.1`, Flask-CORS, Flask-SQLAlchemy, SQLAlchemy `2.x`, `python-dotenv`, `itsdangerous`, Werkzeug |
| **Database** | SQLite (local dev via `DATABASE_URL`) — PostgreSQL-ready via env var swap |
| **Frontend** | HTML5, CSS3, Vanilla JS, locally bundled Leaflet `1.9.4`, Service Worker, IndexedDB, Web App Manifest |
| **Testing** | `pytest` (`41` isolated automated tests in `tests/`) |
| **Production WSGI** | Gunicorn (Linux/macOS via environment marker in `backend/requirements.txt`) |

---

## Project Structure

```text
Simhastha-2028-Crowd-Management/
├── assets/
│   └── Simhastha logo.png          # Project branding & PWA icon
├── backend/
│   ├── app.py                      # Flask app factory, CORS, static/PWA serving, WSGI export (`app`)
│   ├── auth.py                     # Signed Bearer token & X-API-Key decorators
│   ├── config.py                   # Env-driven config & SQLite/PostgreSQL URL normalization
│   ├── models.py                   # 7 SQLAlchemy models + threshold helpers
│   ├── seed.py                     # Idempotent Ujjain seed data
│   ├── validators.py               # Shared JSON/type/enum input validation
│   ├── requirements.txt            # Runtime dependencies (+ Gunicorn on non-Windows)
│   ├── requirements-dev.txt        # Test dependencies (pytest)
│   └── routes/                     # Modular blueprints (auth, zones, sanitation, lost_found, volunteers, parking, river_alerts)
├── frontend/
│   ├── index.html                  # Pilgrim mobile-first PWA (/)
│   ├── admin.html                  # Admin Command & Control Portal (/admin)
│   ├── manifest.json               # Installable PWA manifest
│   ├── sw.js                       # Service Worker (shell v3 + SW auth bypass)
│   ├── css/                        # style.css (Pilgrim), admin.css (Admin)
│   ├── js/                         # app.js, admin.js, db.js, i18n.js, map.js
│   └── vendor/leaflet/             # Locally bundled Leaflet 1.9.4 assets
├── tests/
│   ├── conftest.py                 # Isolated temp SQLite DB & dummy test env vars
│   ├── test_thresholds.py          # 20 unit tests for crowd & parking thresholds
│   ├── test_crowd_api.py           # 15 API, auth, validation & PWA smoke tests
│   └── test_modules_api.py         # 6 CRUD, consent & idempotent seed tests
├── docs/                           # Complete Unit I–V & API documentation
├── .env.example                    # Placeholder environment variables
├── Procfile                        # Linux WSGI start command (Gunicorn)
├── render.yaml                     # Optional Render deployment blueprint
└── README.md
```

---

## Quick Start (Windows PowerShell)

1. **Clone the repository**
   ```powershell
   git clone https://github.com/gulshanjatwa-5577/Simhastha-2028-Crowd-Management.git
   cd Simhastha-2028-Crowd-Management
   ```

2. **Create a virtual environment and install dependencies**
   ```powershell
   python -m venv venv
   .\venv\Scripts\python.exe -m pip install --upgrade pip
   .\venv\Scripts\pip.exe install -r backend\requirements.txt
   .\venv\Scripts\pip.exe install -r backend\requirements-dev.txt
   ```

3. **Create your local `.env` file**
   ```powershell
   Copy-Item .env.example .env
   ```
   Edit `.env` and fill in your own strong values for `SECRET_KEY`, `CCTV_API_KEY`, and `ADMIN_DEFAULT_PASSWORD`. Never commit `.env` to Git.

4. **Start the Flask server**
   ```powershell
   .\venv\Scripts\python.exe -m backend.app
   ```
   - **Pilgrim PWA:** `http://127.0.0.1:5000/`
   - **Admin Portal:** `http://127.0.0.1:5000/admin` (username: `admin`, password: value of `ADMIN_DEFAULT_PASSWORD` in your local `.env`)
   - **Health Check:** `http://127.0.0.1:5000/api/health`

5. **Run the automated test suite**
   ```powershell
   .\venv\Scripts\python.exe -m pytest -v
   ```
   All tests run against isolated temporary SQLite databases with dummy test env vars — your local `.env` and `backend/simhastha_2028.db` are never modified.

---

## Documentation Index

- [Unit I — Problem Statement & Overview](docs/01_Problem_Statement.md)
- [Unit II — Software Requirements Specification (SRS)](docs/02_SRS.md)
- [Unit III — System Design, Mermaid Diagrams & Git Workflow](docs/03_System_Design.md)
- [Unit IV — Automated Backend Test Report (`41 passed`)](docs/04_Test_Report.md)
- [REST API Reference](docs/05_API_Docs.md)
- [Unit V — Deployment Guide, Ethics & Viva Q&As](docs/06_Deployment_and_Viva_Guide.md)

---

## Demo & Simulation Disclaimer

- **Simulated Crowd Feeds:** No live CCTV hardware is attached. Crowd updates are driven by the API-key-protected endpoint (`POST /api/crowd-update`) or the Admin Portal simulation sliders (`POST /api/admin/simulate-crowd`).
- **Demo Admin Account:** Seeded automatically from `ADMIN_DEFAULT_PASSWORD` in your local `.env` for evaluation purposes. Always rotate credentials in production.
- **Placeholder Helpline:** The Mela Control Room number shown in the SOS tab (`+91-734-000-0100`) is a **demo placeholder** and must be replaced with the official Ujjain Simhastha helpline before real-world deployment.
- **Offline Map Tiles:** OpenStreetMap raster tiles cache as you browse online; a stylized offline Shipra River corridor and coordinate grid ensure the map stays usable without internet.

---

## Author & License

- **Author:** **Gulshan Jatwa** ([`gulshan.jatwa@avantika.edu.in`](mailto:gulshan.jatwa@avantika.edu.in))
- **Repository:** [gulshanjatwa-5577/Simhastha-2028-Crowd-Management](https://github.com/gulshanjatwa-5577/Simhastha-2028-Crowd-Management)
- **License:** Academic / educational project — no formal license file has been added yet. Add an `MIT` or preferred `LICENSE` file if distributing publicly.
