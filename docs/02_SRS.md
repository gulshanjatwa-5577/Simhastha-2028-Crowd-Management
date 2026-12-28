# Unit II — Software Requirements Specification (SRS)

**Project:** Ujjain Simhastha 2028 Crowd Management & Offline Safety System  
**Standard:** Simplified IEEE 830 structure tailored for academic & engineering review  

---

## 1. Functional Requirements (FR)

| ID | Module | Requirement | Status |
| :--- | :--- | :--- | :--- |
| **FR-1** | Crowd Monitoring | System shall list all monitored Ujjain ghats and temples (`GET /api/zones`) with `current_crowd`, `max_capacity`, `crowd_percentage`, `status`, and aggregate summary counts. | Implemented |
| **FR-2** | Threshold Calculation | System shall auto-calculate zone status as `Green` (`< 70%`), `Yellow` (`70%–90%` inclusive), or `Red` (`> 90%`), guarding safely against zero/negative capacity. | Implemented |
| **FR-3** | CCTV Ingestion API | System shall expose `POST /api/crowd-update` protected by the `X-API-Key` header matching `CCTV_API_KEY`, validating positive `zone_id` and non-negative integer `current_crowd` (rejecting booleans/floats/strings). | Implemented |
| **FR-4** | Safe Alternative Alerts | Pilgrim UI shall automatically display a high-visibility alert banner for any `Red` zone and recommend the nearest `Green` zone calculated using Haversine distance. | Implemented |
| **FR-5** | Offline-First PWA | System shall serve a valid `manifest.json` and root-scoped Service Worker (`sw.js`) caching the app shell, CSS/JS, bundled Leaflet assets, and branding logo, while caching API `GET` snapshots in IndexedDB (`SimhasthaOfflineDB`). | Implemented |
| **FR-6** | Offline Detection | When a network fetch fails or `sw.js` returns a cached API response (`X-From-SW-Cache: 1`), the UI shall switch to **Offline Mode**, display the fallback banner, and preserve last-synced data. | Implemented |
| **FR-7** | Interactive Map | System shall provide an interactive **Leaflet.js 1.9.4** map (locally bundled, no CDN dependency) centered on Ujjain ghats with layer filters (Zones, Sanitation/Aid, Parking), color-coded markers, and an offline Shipra River vector + grid fallback. | Implemented |
| **FR-8** | Emergency SOS | Pilgrim UI shall provide a prominent SOS button that attempts to read GPS coordinates (`navigator.geolocation`), degrades gracefully if denied/unavailable, generates a prefilled `sms:` emergency alert link, and displays `tel:` helpline cards (`112`, `108`, demo control room). | Implemented |
| **FR-9** | Multi-Language UI | Pilgrim UI shall dynamically switch key interface labels between **English (`en`)**, **Hindi (`hi`)**, **Marathi (`mr`)**, and **Gujarati (`gu`)** and persist the choice in `localStorage`. | Implemented |
| **FR-10** | Unified Search | Pilgrim UI shall filter ghats/temples, sanitation/water/medical points, parking slots, and Lost & Found reports in real time via a single search bar. | Implemented |
| **FR-11** | Lost & Found (Consent) | Public users may view consented reports (`GET /api/lost-found`) and submit new missing-person reports (`POST /api/lost-found`) **only** when literal boolean `consent_given: true` is supplied. Only authenticated Admins may toggle status (`Missing`/`Found`). | Implemented |
| **FR-12** | Sanitation & Aid | System shall serve public facility readiness (`Toilet`, `Water`, `Medical`) and allow Admins to create/update status (`Functional`, `Needs Cleaning`, `Empty`). | Implemented |
| **FR-13** | Parking Availability | System shall list satellite parking slots (`GET /api/parking`), auto-calculate status (`Available > 20%`, `Limited 1%–20%`, `Full = 0`), reject `available_slots > total_capacity`, and allow Admin updates. | Implemented |
| **FR-14** | Volunteers Network | System shall list volunteer deployments (`GET /api/volunteers`) and allow authenticated Admins to add, update (zone/task/status), and remove records. | Implemented |
| **FR-15** | River Safety Alerts | System shall display the latest **Shipra** river water level, weather note, and alert level (`Safe`/`Warning`/`Danger`) on both `/` and `/admin`, with Admin-only update routes. | Implemented |
| **FR-16** | Admin Authentication | System shall verify hashed passwords (`werkzeug.security`) on `POST /api/auth/login`, issue signed timed Bearer tokens (`itsdangerous`), verify sessions on `GET /api/auth/me`, store tokens only in `sessionStorage`, and log out gracefully on `401`/`403`. | Implemented |
| **FR-17** | Admin Crowd Simulation | Admin Portal (`/admin`) shall provide per-zone sliders (`0` to `max_capacity`) calling `POST /api/admin/simulate-crowd` with Admin Bearer auth so `CCTV_API_KEY` is never exposed in browser JavaScript. | Implemented |

---

## 2. Non-Functional Requirements (NFR)

| Category | Requirement | Implementation |
| :--- | :--- | :--- |
| **Offline Resilience** | Core UI and last-known safety data must remain accessible when cellular service drops. | Service Worker (`simhastha-2028-shell-v3`) + IndexedDB (`SimhasthaOfflineDB`) + local Leaflet bundle + offline river/grid canvas layer. |
| **Security** | Zero hardcoded secrets; protect write endpoints and prevent cache leaks of authenticated calls. | Env vars via `python-dotenv`; `hmac.compare_digest` for `X-API-Key`; `URLSafeTimedSerializer` Bearer tokens; SW bypasses non-`GET`, `Authorization` headers, `/api/auth/*`, and `/api/admin/*`. |
| **Privacy & Ethics** | Missing-person details require informed consent; avoid persistent sensitive browser storage. | Strict `consent_given is True` backend check; Admin token stored in `sessionStorage` (cleared when tab closes); `password_hash` excluded from API responses. |
| **Performance** | Fast initial render and predictable polling load on mobile devices. | Vanilla JS/CSS (no heavy frontend bundler), 15-second online polling interval, local Leaflet assets (~167 KB), bounded OSM tile cache (`160` tiles max). |
| **Accessibility & Usability** | High contrast in bright outdoor conditions and multilingual support for pilgrims. | Deep Navy (`#0A2540`), Saffron (`#FF6B00`), Sacred Gold (`#D4A017`) palette, semantic HTML labels, `aria-live` alert/status regions, 5-tab thumb-friendly bottom nav, 4 languages. |
| **Maintainability** | Modular codebase compatible with future upgrades (PostgreSQL, YOLOv8, CI). | Flask blueprint modules under `backend/routes/`, shared `validators.py`, SQLAlchemy ORM, PEP 8 conventions, separated `requirements-dev.txt`, and `41` automated `pytest` tests. |
| **Portability** | Run cleanly on Windows local dev and Linux cloud WSGI servers. | `DATABASE_URL` env override, relative SQLite path normalization in `config.py`, and platform-marked `gunicorn` dependency in `backend/requirements.txt`. |

---

## 3. Hardware & Software Requirements

### Development & Testing Environment
- **OS:** Windows 10/11, macOS, or Linux
- **CPU / RAM:** Dual-core CPU, 4 GB RAM minimum (8 GB recommended)
- **Runtime:** Python `3.11+` (verified on Python `3.15.3`)
- **Libraries (Runtime):** `Flask`, `Flask-CORS`, `Flask-SQLAlchemy`, `SQLAlchemy`, `python-dotenv`, `itsdangerous`, `Werkzeug`, and `gunicorn` (Linux/macOS only)
- **Libraries (Dev/Test):** `pytest` (`backend/requirements-dev.txt`)
- **Version Control:** Git + GitHub
- **Frontend:** HTML5, CSS3, Vanilla JS (ES2020+), locally bundled Leaflet `1.9.4`

### Client / Pilgrim Device Requirements
- Modern mobile or desktop browser supporting Service Workers, IndexedDB, Geolocation API, and `sms:`/`tel:` URI schemes (Chrome, Edge, Safari, Firefox).
- **HTTPS** required on non-`localhost` deployments for Service Worker registration and GPS access.
