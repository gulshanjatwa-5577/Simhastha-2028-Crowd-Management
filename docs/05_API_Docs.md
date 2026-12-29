# REST API Reference

**Base URL (local):** `http://127.0.0.1:5000`  
**Content-Type:** `application/json`  
**CORS:** Enabled on `/api/*` (`Content-Type`, `Authorization`, `X-API-Key`)  

---

## Authentication Modes

| Auth Type | Header Required | Used By |
| :--- | :--- | :--- |
| **Public** | None | Pilgrim PWA reads & consented Lost & Found submission |
| **X-API-Key** | `X-API-Key: <CCTV_API_KEY>` | Machine-to-machine CCTV crowd ingestion (`POST /api/crowd-update`) |
| **Admin Bearer** | `Authorization: Bearer <token>` | Signed token issued by `POST /api/auth/login` (8-hour default expiry); requires `role == "Admin"` for writes |

Standard JSON error shape across `400`, `401`, `403`, `404`, `405`, `413`, `500`:
```json
{ "error": "Human-readable error description." }
```

---

## 1. Health Check

### `GET /api/health` — Public
Returns service liveness status (`200`).
```json
{
  "status": "ok",
  "service": "Ujjain Simhastha 2028 Crowd Management API"
}
```

---

## 2. Authentication (`backend/routes/auth.py`)

### `POST /api/auth/login` — Public
Verifies hashed password and issues a signed Bearer token.
- **Request:**
```json
{ "username": "admin", "password": "<ADMIN_DEFAULT_PASSWORD>" }
```
- **Responses:** `200` (token + user profile without `password_hash`), `400` (missing/invalid input), `401` (invalid credentials), `500`.
```json
{
  "token": "<signed-bearer-token>",
  "token_type": "Bearer",
  "expires_in": 28800,
  "user": { "id": 1, "username": "admin", "role": "Admin", "created_at": "..." }
}
```

### `GET /api/auth/me` — Bearer Token
Returns the authenticated user profile (`200`) or `401` if missing, invalid, or expired.

---

## 3. Crowd Zones & Updates (`backend/routes/zones.py`)

### `GET /api/zones` — Public
Lists all Ujjain zones ordered by `id` with calculated percentages and summary counts (`200`).
```json
{
  "zones": [
    {
      "id": 1,
      "name": "Ram Ghat",
      "category": "Ghat",
      "lat": 23.1828,
      "lng": 75.7647,
      "current_crowd": 4100,
      "max_capacity": 5000,
      "crowd_percentage": 82.0,
      "status": "Yellow",
      "updated_at": "2026-12-28T06:20:47+00:00"
    }
  ],
  "summary": {
    "total_zones": 5,
    "green": 2,
    "yellow": 2,
    "red": 1,
    "total_crowd": 16290,
    "total_capacity": 23000
  }
}
```

### `POST /api/crowd-update` — `X-API-Key`
Updates a zone's crowd count from CCTV analytics and recalculates `Green`/`Yellow`/`Red`.
- **Request:** `{ "zone_id": 1, "current_crowd": 4750 }` (rejects booleans, floats, strings, negative integers)
- **Responses:** `200` (`{ "message": "...", "zone": {...} }`), `400`, `401`, `404`, `500`.

### `POST /api/admin/simulate-crowd` — Admin Bearer
Identical validation and payload to `POST /api/crowd-update`, allowing the Admin Portal slider to update counts without exposing `CCTV_API_KEY` in browser JS.
- **Responses:** `200`, `400`, `401`, `403`, `404`, `500`.

---

## 4. Sanitation, Water & Medical (`backend/routes/sanitation.py`)

| Method & Path | Auth | Purpose & Key Fields | Codes |
| :--- | :--- | :--- | :--- |
| `GET /api/sanitation` | Public | Returns `{ "sanitation_points": [...] }` | `200`, `500` |
| `POST /api/sanitation` | Admin Bearer | Create point: `name`, `type` (`Toilet`/`Water`/`Medical`), `lat`, `lng`, optional `status` (`Functional`/`Needs Cleaning`/`Empty`) | `201`, `400`, `401`, `403`, `500` |
| `PATCH` / `PUT /api/sanitation/<id>` | Admin Bearer | Partially update `name`, `type`, `status`, `lat`, or `lng` | `200`, `400`, `401`, `403`, `404`, `500` |

---

## 5. Lost & Found (`backend/routes/lost_found.py`)

| Method & Path | Auth | Purpose & Key Fields | Codes |
| :--- | :--- | :--- | :--- |
| `GET /api/lost-found` | Public | Lists consented reports (`consent_given = true`), newest first: `{ "reports": [...] }` | `200`, `500` |
| `POST /api/lost-found` | Public | Submit report. **Requires literal boolean `consent_given: true`**, `person_name`, `last_seen`; optional `age` (`0–130`), `description`, `photo_url`. Defaults `status = "Missing"`. | `201`, `400`, `500` |
| `PATCH` / `PUT /api/lost-found/<id>` | Admin Bearer | Update `status` (`Missing` / `Found`) | `200`, `400`, `401`, `403`, `404`, `500` |

---

## 6. Parking Slots (`backend/routes/parking.py`)

| Method & Path | Auth | Purpose & Key Fields | Codes |
| :--- | :--- | :--- | :--- |
| `GET /api/parking` | Public | Returns `{ "parking_slots": [...] }` | `200`, `500` |
| `POST /api/parking` | Admin Bearer | Create lot: `name` (unique), `lat`, `lng`, `total_capacity` (`> 0`), `available_slots` (`0..total_capacity`), optional `status` (`Available`/`Limited`/`Full`; auto-calculated if omitted) | `201`, `400`, `401`, `403`, `500` |
| `PATCH` / `PUT /api/parking/<id>` | Admin Bearer | Update `total_capacity`, `available_slots`, and/or `status` (auto-recalculated when `status` is omitted) | `200`, `400`, `401`, `403`, `404`, `500` |

---

## 7. Volunteers Network (`backend/routes/volunteers.py`)

| Method & Path | Auth | Purpose & Key Fields | Codes |
| :--- | :--- | :--- | :--- |
| `GET /api/volunteers` | Public | Returns `{ "volunteers": [...] }` | `200`, `500` |
| `POST /api/volunteers` | Admin Bearer | Create volunteer: `name`, `phone`, `current_zone`, `active_task`, optional `status` (`Active`/`Standby`/`Off Duty`) | `201`, `400`, `401`, `403`, `500` |
| `PATCH` / `PUT /api/volunteers/<id>` | Admin Bearer | Update `name`, `phone`, `current_zone`, `active_task`, or `status` | `200`, `400`, `401`, `403`, `404`, `500` |
| `DELETE /api/volunteers/<id>` | Admin Bearer | Remove volunteer record | `200`, `401`, `403`, `404`, `500` |

---

## 8. Shipra River Alerts (`backend/routes/river_alerts.py`)

| Method & Path | Auth | Purpose & Key Fields | Codes |
| :--- | :--- | :--- | :--- |
| `GET /api/river-alerts` | Public | Lists alerts newest first: `{ "river_alerts": [...] }` | `200`, `500` |
| `POST /api/river-alerts` | Admin Bearer | Create alert: `river_name` (default `"Shipra"`), `water_level_meters` (`>= 0`), `alert_level` (`Safe`/`Warning`/`Danger`), optional `weather_note` | `201`, `400`, `401`, `403`, `500` |
| `PATCH` / `PUT /api/river-alerts/<id>` | Admin Bearer | Update `river_name`, `water_level_meters`, `alert_level`, or `weather_note` | `200`, `400`, `401`, `403`, `404`, `500` |

---

## 9. Same-Origin PWA & Static Routes (`backend/app.py`)

| Path | Content / Notes |
| :--- | :--- |
| `GET /` | Pilgrim mobile-first offline PWA (`frontend/index.html`) |
| `GET /admin` | Admin Command & Control Portal (`frontend/admin.html`) |
| `GET /manifest.json` | Web App Manifest (`application/manifest+json`, `Cache-Control: no-cache`) |
| `GET /sw.js` | Service Worker (`Service-Worker-Allowed: /`, `Cache-Control: no-cache`) |
| `GET /assets/<path>` | Branding logo from `assets/` |
| `GET /css/<path>`, `/js/<path>`, `/vendor/<path>` | Stylesheets, JS modules, and locally bundled Leaflet `1.9.4` |
