# Unit V — Deployment Guide, Ethics & Viva Preparation

**Project:** Ujjain Simhastha 2028 Crowd Management & Offline Safety System  

---

## 1. Production Deployment Guide (Linux Cloud / Render / Railway)

The project uses Flask's built-in server for **local development only**. In production, run it behind **Gunicorn** (Linux WSGI server) with **HTTPS** and **PostgreSQL**.

### Deployment Files Included
- `backend/requirements.txt`: includes `gunicorn>=22.0,<24.0; sys_platform != "win32"` so Gunicorn installs automatically on Linux servers without breaking Windows virtual environments.
- `Procfile`: defines the web start command using the exported WSGI app `backend.app:app`:
  ```text
  web: gunicorn backend.app:app --bind 0.0.0.0:$PORT --workers 2 --threads 4 --timeout 120
  ```
- `render.yaml`: optional Render blueprint with secret environment variables marked `sync: false` (no hardcoded secrets).

### Step-by-Step Deployment Checklist
1. **Provision Managed PostgreSQL** (strongly recommended over SQLite — see caveat below) and install a PostgreSQL driver such as `psycopg[binary]>=3.2` when switching `DATABASE_URL` to `postgresql://...`.
2. **Set Required Environment Variables** in your hosting dashboard:
   - `SECRET_KEY`: strong random 32+ byte string (used to sign Bearer tokens).
   - `CCTV_API_KEY`: strong random key shared only with CCTV ingestion services.
   - `ADMIN_DEFAULT_PASSWORD`: initial password for the seeded `admin` user (change immediately after first login).
   - `DATABASE_URL`: PostgreSQL connection string (or `sqlite:///backend/simhastha_2028.db` for quick temporary demos).
   - `FLASK_DEBUG`: set to `false`.
   - `CORS_ORIGINS`: restrict to your production origin (e.g., `https://your-app.onrender.com`).
3. **Important SQLite Ephemeral-Disk Caveat:** Many free cloud hosts reset local files on every redeploy/restart. If you deploy with SQLite on an ephemeral disk, updates (crowd counts, Lost & Found reports, river alerts) will revert to seeded defaults on restart. Switching `DATABASE_URL` to PostgreSQL persists data reliably and supports multiple Gunicorn workers cleanly (if using SQLite temporarily, use `--workers 1 --threads 4` to avoid write locks).
4. **Enable HTTPS (Mandatory for Mobile PWA):** Browsers require a secure context (`https://` or `http://localhost`) for **Service Worker registration**, **app install prompts**, and the **Geolocation API (SOS GPS)**.
5. **Verify Post-Deploy:**
   - Open `https://<your-domain>/api/health` -> `200 {"status": "ok"}`.
   - Open `https://<your-domain>/` -> verify logo, zones, river strip, Service Worker active.
   - Open `https://<your-domain>/admin` -> sign in using the configured `ADMIN_DEFAULT_PASSWORD`.

---

## 2. Security & Ethics Checklist

- [x] **No hardcoded secrets:** `SECRET_KEY`, `CCTV_API_KEY`, and `ADMIN_DEFAULT_PASSWORD` load strictly from environment variables (`.env` is git-ignored).
- [x] **Password hashing:** `werkzeug.security.generate_password_hash` / `check_password_hash`; `password_hash` is never returned in JSON.
- [x] **Constant-time API key check:** `hmac.compare_digest` validates `X-API-Key`.
- [x] **Session hygiene:** Admin Bearer token lives only in `sessionStorage` and clears when the browser tab closes.
- [x] **Service Worker cache safety:** Non-`GET` mutations, `Authorization`-bearing requests, `/api/auth/*`, and `/api/admin/*` are always network-only.
- [x] **XSS prevention:** Frontend escapes all dynamic text before DOM insertion.
- [x] **Lost & Found consent:** Backend strictly enforces literal boolean `consent_given: true` before storing or displaying any missing-person report.
- [x] **Honest demo disclaimer:** Demo Mela Control Room phone number (`+91-734-000-0100`) and simulated CCTV feeds are clearly labeled.

---

## 3. Future Roadmap

1. **Computer Vision Crowd Analytics:** Integrate a **YOLOv8 / CSRNet** crowd-density estimator running on edge CCTV servers that posts live counts directly to `POST /api/crowd-update` using `X-API-Key`.
2. **Real SMS / Alert Gateway:** Connect the SOS button and `Red` crowd threshold events to an official SMS/IVR gateway (e.g., CDAC/NIC/Twilio) and verified Ujjain Mela Control Room numbers.
3. **Pre-Bundled Offline Vector Map Tiles:** Package compact PMTiles/MBTiles covering Ujjain so detailed street maps work offline even on a pilgrim's very first open.
4. **Role-Based Volunteer Portal:** Extend the existing `Volunteer` role in `User` to give field volunteers a dedicated mobile task-check-in view.
5. **Continuous Integration (CI):** Add a GitHub Actions workflow running `pytest -v` and `flake8` on every pull request targeting `main`.

---

## 4. Top 10 Viva Q&As (B.Tech CSE 2nd Year)

1. **What problem does your project solve?**  
   It helps prevent overcrowding at Ujjain Simhastha 2028 ghats by monitoring crowd density in real time, recommending safer `Green` alternatives, and keeping essential safety info accessible offline when cellular networks fail.

2. **Why did you choose Flask + SQLAlchemy + SQLite?**  
   Flask is lightweight, modular (via Blueprints), and easy to test. SQLAlchemy abstracts SQL so switching from local SQLite to production PostgreSQL only requires changing `DATABASE_URL`.

3. **How are the crowd safety thresholds calculated?**  
   `percentage = (current_crowd / max_capacity) * 100`. Strictly below `70%` is `Green` (Safe), `70%–90%` inclusive is `Yellow` (Moderate), and strictly above `90%` is `Red` (High Crowd Alert). Zero/negative capacities are guarded to avoid division by zero.

4. **How does the app work without internet?**  
   It combines two layers: a **Service Worker (`sw.js`)** that caches the app shell, bundled Leaflet library, logo, and API `GET` responses, and **IndexedDB (`SimhasthaOfflineDB`)** that stores JSON snapshots of zones, sanitation, parking, river alerts, and Lost & Found reports.

5. **How does the frontend know when it's showing cached data instead of live data?**  
   When a live `/api/*` request fails inside `sw.js`, the Service Worker attaches a custom header `X-From-SW-Cache: 1` to the fallback response. `app.js` detects that header and flips the badge to **Offline Mode**, even if the phone still shows Wi-Fi connected.

6. **Why did you bundle Leaflet.js locally instead of using a CDN?**  
   A CDN link breaks if a user opens the app with poor/no internet or blocked external hosts. Bundling Leaflet `1.9.4` inside `frontend/vendor/leaflet/` guarantees the map works reliably offline along with our canvas grid and Shipra River vector fallback.

7. **How is the Admin Portal secured without exposing `CCTV_API_KEY`?**  
   Browser JS never sees `CCTV_API_KEY`. Admins log in via `POST /api/auth/login` (password verified via Werkzeug hash) and receive a signed timed Bearer token stored in `sessionStorage`. The Admin slider calls `POST /api/admin/simulate-crowd`, while CCTV hardware uses `POST /api/crowd-update` with `X-API-Key`.

8. **Why does the Service Worker skip requests with an `Authorization` header?**  
   Caching authenticated responses or `/api/auth/*` endpoints could leak private session data across users or serve stale auth state. Making them network-only keeps security boundaries clean.

9. **Why is `consent_given: true` required on Lost & Found?**  
   Missing-person reports contain personal details and last-known locations. Requiring literal boolean `true` enforces informed consent ethically and prevents accidental or unconsented public listings.

10. **How did you test the backend safely without corrupting real data?**  
    In `tests/conftest.py`, dummy environment variables and a temporary SQLite `DATABASE_URL` are set *before* importing `backend.app`. All **41 automated `pytest` tests** run against fresh temporary databases, leaving `.env` and `backend/simhastha_2028.db` completely untouched.
