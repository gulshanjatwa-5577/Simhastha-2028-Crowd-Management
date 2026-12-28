# Unit IV — Automated Backend Test Report

**Project:** Ujjain Simhastha 2028 Crowd Management & Offline Safety System  
**Branch:** `test/backend-pytest`  
**Date:** 2026-12-28  
**Environment:** Windows (`win32`), Python `3.15.3`, `pytest 9.2.0`, `pluggy 1.7.0`  

---

## 1. Command Run & Summary

```powershell
.\venv\Scripts\python.exe -m pytest -v
```

| Metric | Result |
| :--- | :--- |
| **Total Tests Collected** | **41** |
| **Passed** | **41** |
| **Failed** | **0** |
| **Warnings / Errors** | **0** |
| **Execution Time** | **4.58s** |
| **Production DB (`backend/simhastha_2028.db`)** | Untouched (isolated temp SQLite DB used) |
| **Real `.env` File** | Untouched and git-ignored (dummy env vars set in `conftest.py`) |

All 41 tests passed on the first run; no application code fixes were required.

---

## 2. How Database Isolation Works (`tests/conftest.py`)

Before importing `backend.app`, `tests/conftest.py` sets dummy values for `SECRET_KEY`, `CCTV_API_KEY`, `ADMIN_DEFAULT_PASSWORD`, and `DATABASE_URL` pointing to a temporary directory (`tempfile.mkdtemp()`). Because `python-dotenv` does not override environment variables that are already set, the real `.env` and `backend/simhastha_2028.db` are never modified or logged.

For each individual test function, the `app` fixture creates a fresh SQLite file inside pytest's `tmp_path`, creates all tables, seeds sample Ujjain records, yields the Flask test app, and disposes the engine cleanly after the test finishes.

---

## 3. What Each Test File Checks (Viva Summary)

### A. `tests/test_thresholds.py` (20 tests)
Checks the **pure business logic** in `backend/models.py` without needing HTTP calls:
- **Crowd safety thresholds (`calculate_zone_status`)**: verifies `Green` (`< 70%`), `Yellow` (`70%` to `90%` inclusive), and `Red` (`> 90%`), including exact edge cases (`69.9%`, `70.0%`, `90.0%`, `90.1%`, `0%`, `100%`, overcrowding `> 100%`, and safe handling of `0` / negative capacity so division-by-zero cannot happen).
- **`Zone` model helper**: verifies `crowd_percentage` rounds to 1 decimal place and `recalculate_status()` updates `status` accurately.
- **Parking availability (`calculate_parking_status` & `ParkingSlot.recalculate_status`)**: checks `Full` (`0` or negative/zero capacity), `Limited` (`1%` to `20%` inclusive), and `Available` (`> 20%`).

### B. `tests/test_crowd_api.py` (15 tests)
Checks the **core API endpoints, authentication, validation, and PWA routes**:
- **Health & Zones**: `GET /api/health` returns `200`; `GET /api/zones` returns all 5 seeded Ujjain locations (`Ram Ghat`, `Triveni Ghat`, `Dutt Akhada`, `Narsing Ghat`, `Mahakal Lok`) with accurate summary counts.
- **CCTV Crowd Update security (`POST /api/crowd-update`)**: rejects missing or wrong `X-API-Key` with `401`.
- **Input validation**: rejects negative numbers, booleans (`True` is a subclass of `int` in Python), floats, strings, non-positive `zone_id`, and empty payloads with `400`; returns `404` for a non-existent `zone_id`.
- **Status recalculation**: verifies a valid key updates Ram Ghat (`max_capacity = 5000`) across `Green` (`2500`), `Yellow` (`4000`), and `Red` (`4750`).
- **Admin authentication (`POST /api/auth/login` & `GET /api/auth/me`)**: rejects wrong passwords (`401`), issues a signed Bearer token for valid Admin login (`200`) without exposing `password_hash`, and verifies `/api/auth/me` rejects missing/tampered tokens (`401`).
- **Admin simulation (`POST /api/admin/simulate-crowd`)**: blocks unauthenticated requests (`401`) and updates Triveni Ghat to `Red` with an Admin Bearer token (`200`).
- **Static & PWA smoke checks**: verifies `/` and `/admin` return `200`, `/sw.js` returns `Service-Worker-Allowed: /` and `Cache-Control: no-cache`, `/manifest.json` serves `application/manifest+json`, and unknown `/api/*` paths return JSON `404`.

### C. `tests/test_modules_api.py` (6 tests)
Checks **all supporting safety modules and idempotent seeding**:
- **Lost & Found**: rejects reports without literal boolean `consent_given: true` (`False`, `"true"`, `1`, `None` -> `400`); accepts valid consented reports (`201`); blocks unauthenticated `PATCH` (`401`); allows Admin to toggle `Missing` -> `Found`.
- **Sanitation / Water / Medical**: verifies public `GET` returns 5 seeded points, unauthenticated `POST`/`PATCH` return `401`, and Admin writes persist.
- **Parking**: verifies public `GET`, unauthenticated `PATCH` -> `401`, exceeding `total_capacity` -> `400`, and automatic recalculation to `Full` (`0` slots) and `Limited` (`10%` free).
- **Volunteers Network**: checks public `GET`, unauthenticated `POST`/`DELETE` -> `401`, full Admin CRUD (`POST` -> `PATCH` -> `DELETE`), and `404` on deleting an already removed record.
- **Shipra River Alerts**: confirms seeded `Shipra` / `Safe` record on public `GET`, blocks unauthenticated `PATCH` (`401`), and confirms Admin updates persist.
- **Idempotent seeding (`seed_database`)**: runs the seed routine multiple times and confirms table counts remain identical (always 5 zones and 1 `admin` user — no duplicates).

---

## 4. Test Dependency Separation

- Runtime packages stay in `backend/requirements.txt`.
- Development/testing dependency (`pytest>=8.0.0,<10.0.0`) is kept separate in `backend/requirements-dev.txt`.

---

## 5. Short Viva Q&A Notes

- **Why use a temporary SQLite DB in tests?** So running tests never alters or pollutes real application data in `backend/simhastha_2028.db`, and every test starts from a clean, predictable state.
- **Why test `True` as an invalid crowd count?** In Python, `bool` inherits from `int` (`isinstance(True, int)` is `True`), so our validator explicitly rejects booleans before accepting integers.
- **Why check `seed_database()` twice?** Startup scripts often run more than once (e.g., server restarts); idempotent seeding guarantees duplicate ghats or duplicate `admin` users are never inserted.
- **Why separate `requirements-dev.txt`?** Production servers only install runtime libraries (`Flask`, `SQLAlchemy`, etc.), keeping deployments smaller and faster.
