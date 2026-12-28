# Unit I — Problem Statement & Project Overview

**Project:** Ujjain Simhastha 2028 Crowd Management & Offline Safety System  
**Author:** Gulshan Jatwa  
**Domain:** Civic Safety, Smart Pilgrimage Logistics, Offline-First Web Systems  

---

## 1. Background & Problem Statement

Ujjain Simhastha (Kumbh Mela), held every 12 years along the sacred Shipra River in Madhya Pradesh, attracts **tens of millions of pilgrims** during peak bathing (*Shahi Snan*) days. Managing such extreme crowd density in historic ghat corridors presents four interconnected safety challenges:

1. **Overcrowding & Bottleneck Risk:** Popular ghats (such as Ram Ghat and Dutt Akhada) can exceed safe density rapidly while nearby ghats (such as Narsing Ghat or Triveni Ghat) still have capacity. Without real-time visibility and alternative routing, stampede risk increases.
2. **Poor Cellular Connectivity:** During peak gatherings, mobile networks become congested or drop intermittently. Traditional cloud-only apps fail precisely when pilgrims need maps, helpline numbers, or last-known crowd alerts.
3. **Fragmented Safety Information:** Sanitation blocks, drinking water kiosks, medical first-aid posts, satellite parking availability, Shipra River water-level alerts, and Lost & Found desks are often tracked separately instead of in a single unified view.
4. **Slow Field Coordination:** Authorities need a lightweight, authenticated dashboard to monitor crowd thresholds, re-route pilgrims, dispatch volunteers, update facility readiness, and manage consented missing-person reports.

This project addresses these challenges through a **mobile-first offline Progressive Web App (PWA)** for pilgrims paired with an **authenticated Command & Control Admin Portal** backed by a **Python Flask + SQLAlchemy REST API**.

---

## 2. Project Objectives

- Provide live, color-coded crowd monitoring across Ujjain's key ghats and temples using automatic safety thresholds (`Green < 70%`, `Yellow 70–90%`, `Red > 90%`).
- Suggest safer `Green` alternative ghats (ranked by Haversine distance) whenever a zone enters `Red` alert status.
- Ensure pilgrims can still view last-synced data, the stylized Shipra River map corridor, and emergency SOS/SMS tools even when offline via Service Worker caching and IndexedDB snapshots.
- Enforce ethical data handling by requiring explicit guardian/reporter consent (`consent_given = true`) before publishing any Lost & Found report.
- Support multilingual accessibility (**English, Hindi, Marathi, Gujarati**) for diverse pilgrims visiting Ujjain.
- Protect administrative controls and CCTV ingestion endpoints using signed Bearer tokens and constant-time `X-API-Key` verification with zero hardcoded secrets.
- Maintain clean engineering discipline via modular architecture, feature branches, automated `pytest` tests, and clear documentation.

---

## 3. Target Users

| User Group | Primary Needs | Interface Used |
| :--- | :--- | :--- |
| **Pilgrims & Families** | Check safe ghats before walking, find water/toilets/medical posts, check parking, submit consented Lost & Found reports, trigger GPS-prefilled SOS SMS. | Pilgrim Mobile-First PWA (`/`) |
| **On-Ground Volunteers** | View active assignments, assist crowds at assigned zones, support Lost & Found coordination. | Listed in Admin Portal & backed by `/api/volunteers` |
| **Ujjain Mela Authority (Admins)** | Monitor overall occupancy, respond to `Red` crowd spikes, update Shipra River alerts, manage sanitation/parking/volunteers, mark missing persons as Found. | Admin Command & Control Portal (`/admin`) |

---

## 4. Project Scope

### In Scope (Implemented)
- Same-origin Flask REST API + SQLAlchemy ORM with SQLite default and PostgreSQL-ready `DATABASE_URL` configuration.
- Seeded Ujjain locations: **Ram Ghat, Triveni Ghat, Dutt Akhada, Narsing Ghat, Mahakal Lok**.
- Seven relational data models covering zones, users, sanitation points, Lost & Found, volunteers, parking slots, and Shipra river alerts.
- Offline-capable Pilgrim PWA with bundled **Leaflet.js 1.9.4**, Service Worker (`sw.js`), Web App Manifest (`manifest.json`), IndexedDB cache (`db.js`), and 4-language UI toggle (`i18n.js`).
- Authenticated Admin Command Center (`/admin`) with live crowd simulation sliders, Leaflet command map, and management controls for all operational modules.
- Automated `pytest` suite (`41` passing tests) using an isolated temporary SQLite database.

### Out of Scope / Demo-vs-Production Limitations
- **Simulated CCTV Input:** No live camera hardware or computer-vision pipeline is connected yet. Crowd counts are updated via the API-key-protected `POST /api/crowd-update` endpoint or the Admin UI slider (`POST /api/admin/simulate-crowd`).
- **Demo Emergency Helpline:** `112` and `108` are standard Indian emergency numbers, while the Mela Control Room number (`+91-734-000-0100`) is clearly labeled as a **Demo Placeholder** and must be replaced with the official number before real-world use.
- **Map Tiles Offline:** OpenStreetMap raster tiles cache opportunistically as areas are viewed online; the app includes a stylized offline Shipra River vector corridor and coordinate grid fallback so the map stays usable without internet, rather than bundling gigabytes of regional raster tiles.
- **Database Hosting:** Local development uses SQLite (`backend/simhastha_2028.db`); production cloud deployments with ephemeral disks should switch `DATABASE_URL` to managed PostgreSQL.
