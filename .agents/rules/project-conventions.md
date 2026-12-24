---
trigger: always_on
description: Standing development, Git workflow, security, and coding conventions for Ujjain Simhastha 2028 Crowd Management & Offline Safety System.
---

# Project Standing Rules

These rules apply to all future steps and milestones in this repository.

## 1. Tech Stack & Structure
- **Backend**: Python (Flask) + SQLite (`backend/`, `backend/routes/`).
- **Frontend**: HTML5 / CSS3 / Vanilla JS PWA using Leaflet.js, Service Worker, and IndexedDB (`frontend/`, `frontend/css/`, `frontend/js/`).
- **Tests & Docs**: `tests/` and `docs/`.
- Keep the existing `assets/` directory untouched unless explicitly asked to modify it.

## 2. Git Workflow
- Never commit directly to `main` after the initial setup commit.
- Create and work on dedicated **feature branches** (e.g., `feat/backend-api`, `feat/offline-pwa`, `fix/<short-name>`).
- Verify changes (tests/checks) before committing.
- Push **clean, well-scoped commits** with conventional commit messages after each verified milestone.

## 3. Coding Standards
- Follow **PEP 8** strictly for all Python code (naming, imports, 4-space indentation, line length, docstrings).
- Write clear, concise comments explaining non-obvious logic and design decisions.
- Include proper **error handling** and input validation on backend routes, database operations, and frontend async/offline flows.

## 4. Security & Secrets
- **Never hardcode secrets**, API keys, passwords, or signing tokens in source code or commits.
- Load all sensitive configuration from environment variables (documented as placeholders in `.env.example`).
- Ensure `.env` and SQLite `*.db` files remain ignored by `.gitignore`.
