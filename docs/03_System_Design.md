# Unit III — System Design & Architecture

**Project:** Ujjain Simhastha 2028 Crowd Management & Offline Safety System  

This document captures the high-level architecture, database schema, safety threshold logic, offline PWA data flow, and Git collaboration workflow used in this repository.

---

## 1. High-Level Architecture

Flask serves both the REST API (`/api/*`) and the frontend static files (`/`, `/admin`, `/sw.js`, `/manifest.json`, `/assets/*`) from the **same origin**. Same-origin serving removes cross-origin cookie/SW restrictions and keeps deployment simple.

```mermaid
flowchart LR
    subgraph Clients["Client Layer"]
        P["Pilgrim Mobile PWA (/)"]
        A["Admin Portal (/admin)"]
        C["CCTV Analytics Feed (X-API-Key)"]
    end

    subgraph Offline["Browser Offline Layer"]
        SW["Service Worker (sw.js)"]
        IDB["IndexedDB (SimhasthaOfflineDB)"]
    end

    subgraph Server["Flask Backend (backend/app.py)"]
        AUTH["Auth & Guards (auth.py)"]
        BP["REST Blueprints (backend/routes/*)"]
        VAL["Input Validators (validators.py)"]
        ORM["SQLAlchemy Models (models.py)"]
    end

    subgraph Storage["Database Layer"]
        DB["SQLite (dev) / PostgreSQL (prod)"]
    end

    P -->|"GET /api/* & static"| SW
    SW -->|"Network-First API"| BP
    SW -.->|"Fallback cache"| P
    P <-->|"Save / read snapshots"| IDB

    A -->|"Bearer Token (network-only)"| AUTH
    AUTH --> BP
    C -->|"POST /api/crowd-update"| AUTH

    BP --> VAL
    VAL --> ORM
    ORM --> DB
```

---

## 2. Database ER Diagram (7 SQLAlchemy Models)

All models live in `backend/models.py` and use timezone-aware UTC timestamps (`datetime.now(timezone.utc)`).

> Note: Operational tables are currently independent entities designed for low-coupling REST APIs and simple JSON serialization. `volunteers_network.current_zone` stores the zone name as a text label rather than a strict foreign key so deployments can reference sub-sectors flexibly.

```mermaid
erDiagram
    ZONES {
        int id PK
        string name UK
        string category "Ghat | Temple"
        float lat
        float lng
        int current_crowd
        int max_capacity
        string status "Green | Yellow | Red"
        datetime updated_at
    }

    USERS {
        int id PK
        string username UK
        string password_hash
        string role "Admin | Volunteer"
        datetime created_at
    }

    SANITATION_POINTS {
        int id PK
        string name
        string type "Toilet | Water | Medical"
        float lat
        float lng
        string status "Functional | Needs Cleaning | Empty"
        datetime updated_at
    }

    LOST_AND_FOUND {
        int id PK
        string person_name
        int age "nullable"
        string last_seen
        text description "nullable"
        string photo_url "nullable"
        bool consent_given "required true"
        string status "Missing | Found"
        datetime created_at
    }

    VOLUNTEERS_NETWORK {
        int id PK
        string name
        string phone
        string current_zone
        string active_task
        string status "Active | Standby | Off Duty"
    }

    PARKING_SLOTS {
        int id PK
        string name UK
        float lat
        float lng
        int total_capacity
        int available_slots
        string status "Available | Limited | Full"
    }

    RIVER_ALERTS {
        int id PK
        string river_name "default: Shipra"
        float water_level_meters
        string weather_note "nullable"
        string alert_level "Safe | Warning | Danger"
        datetime updated_at
    }
```

---

## 3. Crowd Safety Threshold Flowchart

Implemented in `calculate_zone_status(current_crowd, max_capacity)` inside `backend/models.py`:

```mermaid
flowchart TD
    S(["Incoming Crowd Update"]) --> V{"Valid zone_id & non-negative int?"}
    V -- No --> E400["Return HTTP 400"]
    V -- Yes --> F{"Zone exists in DB?"}
    F -- No --> E404["Return HTTP 404"]
    F -- Yes --> C{"max_capacity <= 0?"}
    C -- Yes --> G["Status = Green (0.0%)"]
    C -- No --> P["pct = (current_crowd / max_capacity) * 100"]
    P --> R{"pct > 90?"}
    R -- Yes --> RED["Status = Red (High Crowd Alert + Suggest Nearest Green)"]
    R -- No --> Y{"pct >= 70?"}
    Y -- Yes --> YEL["Status = Yellow (Moderate Crowd)"]
    Y -- No --> GRN["Status = Green (Safe)"]
    G --> SAVE["Save Zone & Return HTTP 200"]
    RED --> SAVE
    YEL --> SAVE
    GRN --> SAVE
```

Parking availability follows a parallel auto-status helper (`calculate_parking_status`):
- `Full`: `total_capacity <= 0` or `available_slots <= 0`
- `Limited`: `available_slots / total_capacity <= 0.20`
- `Available`: `> 20%` remaining slots

---

## 4. Offline PWA Flow (Service Worker + IndexedDB)

The Service Worker (`frontend/sw.js`, shell cache `simhastha-2028-shell-v3`) intentionally separates **public pilgrim reads** from **authenticated admin traffic**:

```mermaid
flowchart TD
    REQ(["Browser Fetch Event"]) --> M{"Method == GET and no Authorization header?"}
    M -- No --> NET_ONLY["Bypass SW (Network-Only)"]
    M -- Yes --> AUTH_PATH{"Path is /api/auth/* or /api/admin/*?"}
    AUTH_PATH -- Yes --> NET_ONLY
    AUTH_PATH -- No --> TILE{"Host is tile.openstreetmap.org?"}
    TILE -- Yes --> TILE_CACHE["Stale-While-Revalidate (max 160 tiles)"]
    TILE -- No --> API{"Path starts with /api/?"}
    API -- Yes --> TRY_NET["Try Live Flask API"]
    TRY_NET -- Success --> SAVE_CACHE["Update API Cache + IndexedDB"]
    TRY_NET -- Failure --> SW_FALLBACK["Return Cached Response + X-From-SW-Cache: 1"]
    SW_FALLBACK --> IDB_UI["UI flips to Offline Mode & reads IndexedDB"]
    API -- No --> SHELL["Cache-First App Shell (HTML/CSS/JS/Leaflet/Logo)"]
```

If OpenStreetMap tiles are unavailable offline, `frontend/js/map.js` renders a **Canvas Coordinate Grid + stylized Shipra River polyline** underneath all live/cached zone markers so the map stays legible.

---

## 5. Git Branching & Conventional Commits Workflow

Every milestone was developed on its own feature branch, verified before committing, pushed to GitHub, and merged into `main` via Pull Request:

| Branch | Purpose | Merged Commit |
| :--- | :--- | :--- |
| `main` | Initial folder structure, `.gitignore`, `.env.example`, `.agents/rules/` | `b848b8a` |
| `feat/backend-api` | Flask API, SQLAlchemy models, auth, Ujjain seed data | `932a4ba` (PR #1) |
| `feat/pilgrim-pwa` | Mobile-first offline PWA, Leaflet map, i18n, SW, IndexedDB | `d727c4f` (PR #2) |
| `feat/admin-portal` | Admin Command Center, live sliders, SW auth-bypass hardening | `8502cf0` (PR #3) |
| `test/backend-pytest` | Isolated `pytest` suite (`41` tests) + `04_Test_Report.md` | `3e5f9f2` (PR #4) |
| `docs/final-docs-and-deploy` | Unit I–III & V docs, API docs, `README.md`, deployment config | Current branch |

Commit messages follow **Conventional Commits** (`chore:`, `feat(backend):`, `feat(pwa):`, `feat(admin):`, `test:`, `docs:`).
