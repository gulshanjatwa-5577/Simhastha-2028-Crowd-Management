"""Integration tests for health, zones, CCTV updates, auth, and PWA routes."""

import pytest


EXPECTED_SEEDED_ZONES = [
    "Ram Ghat",
    "Triveni Ghat",
    "Dutt Akhada",
    "Narsing Ghat",
    "Mahakal Lok",
]


def test_health_endpoint(client):
    """GET /api/health returns 200 with service status."""
    resp = client.get("/api/health")
    assert resp.status_code == 200
    body = resp.get_json()
    assert body["status"] == "ok"


def test_get_zones_seeded_and_summary(client):
    """GET /api/zones returns all 5 seeded Ujjain zones and summary counts."""
    resp = client.get("/api/zones")
    assert resp.status_code == 200
    data = resp.get_json()

    names = [z["name"] for z in data["zones"]]
    assert names == EXPECTED_SEEDED_ZONES

    summary = data["summary"]
    assert summary["total_zones"] == 5
    assert summary["green"] + summary["yellow"] + summary["red"] == 5
    assert summary["total_crowd"] == sum(z["current_crowd"] for z in data["zones"])
    assert summary["total_capacity"] == sum(
        z["max_capacity"] for z in data["zones"]
    )


def test_crowd_update_unauthorized(client):
    """POST /api/crowd-update rejects missing or invalid X-API-Key with 401."""
    resp_missing = client.post(
        "/api/crowd-update", json={"zone_id": 1, "current_crowd": 1000}
    )
    assert resp_missing.status_code == 401

    resp_wrong = client.post(
        "/api/crowd-update",
        json={"zone_id": 1, "current_crowd": 1000},
        headers={"X-API-Key": "wrong-api-key"},
    )
    assert resp_wrong.status_code == 401


@pytest.mark.parametrize(
    "payload",
    [
        {"zone_id": 1, "current_crowd": -1},       # negative count
        {"zone_id": 1, "current_crowd": True},     # boolean masquerading as int
        {"zone_id": 1, "current_crowd": 12.5},     # float
        {"zone_id": 1, "current_crowd": "500"},    # string
        {"zone_id": 0, "current_crowd": 500},      # non-positive zone_id
        {"zone_id": "one", "current_crowd": 500},  # invalid zone_id type
        {},                                        # missing fields
    ],
)
def test_crowd_update_invalid_payloads(client, api_key_headers, payload):
    """POST /api/crowd-update rejects malformed or invalid values with 400."""
    resp = client.post(
        "/api/crowd-update", json=payload, headers=api_key_headers
    )
    assert resp.status_code == 400


def test_crowd_update_unknown_zone_returns_404(client, api_key_headers):
    """POST /api/crowd-update returns 404 when zone_id does not exist."""
    resp = client.post(
        "/api/crowd-update",
        json={"zone_id": 9999, "current_crowd": 100},
        headers=api_key_headers,
    )
    assert resp.status_code == 404


def test_crowd_update_recalculates_status(client, api_key_headers):
    """Valid X-API-Key updates crowd count and recalculates Green/Yellow/Red."""
    # Ram Ghat has seeded max_capacity = 5000.
    for count, expected_status, expected_pct in (
        (2500, "Green", 50.0),
        (4000, "Yellow", 80.0),
        (4750, "Red", 95.0),
    ):
        resp = client.post(
            "/api/crowd-update",
            json={"zone_id": 1, "current_crowd": count},
            headers=api_key_headers,
        )
        assert resp.status_code == 200
        zone = resp.get_json()["zone"]
        assert zone["current_crowd"] == count
        assert zone["status"] == expected_status
        assert zone["crowd_percentage"] == expected_pct


def test_auth_login_and_me(client):
    """POST /api/auth/login validates password and GET /api/auth/me checks token."""
    bad = client.post(
        "/api/auth/login", json={"username": "admin", "password": "wrong"}
    )
    assert bad.status_code == 401

    good = client.post(
        "/api/auth/login",
        json={"username": "admin", "password": "pytest-dummy-admin-password"},
    )
    assert good.status_code == 200
    data = good.get_json()
    assert "token" in data
    assert data["token_type"] == "Bearer"
    assert data["user"]["role"] == "Admin"
    assert "password_hash" not in data["user"]

    unauth_me = client.get("/api/auth/me")
    assert unauth_me.status_code == 401

    bad_me = client.get(
        "/api/auth/me", headers={"Authorization": "Bearer tampered-token"}
    )
    assert bad_me.status_code == 401

    me = client.get(
        "/api/auth/me", headers={"Authorization": f"Bearer {data['token']}"}
    )
    assert me.status_code == 200
    assert me.get_json()["user"]["username"] == "admin"


def test_admin_simulate_crowd(client, admin_headers):
    """POST /api/admin/simulate-crowd requires Admin auth and updates zone."""
    unauth = client.post(
        "/api/admin/simulate-crowd", json={"zone_id": 2, "current_crowd": 3800}
    )
    assert unauth.status_code == 401

    # Triveni Ghat (id=2) has seeded max_capacity = 4000 -> 3800 = 95% Red.
    ok = client.post(
        "/api/admin/simulate-crowd",
        json={"zone_id": 2, "current_crowd": 3800},
        headers=admin_headers,
    )
    assert ok.status_code == 200
    zone = ok.get_json()["zone"]
    assert zone["name"] == "Triveni Ghat"
    assert zone["status"] == "Red"


def test_static_and_pwa_smoke_routes(client):
    """Smoke-check PWA pages, manifest MIME type, and Service Worker headers."""
    assert client.get("/").status_code == 200
    assert client.get("/admin").status_code == 200

    sw = client.get("/sw.js")
    assert sw.status_code == 200
    assert sw.headers.get("Service-Worker-Allowed") == "/"
    assert "no-cache" in sw.headers.get("Cache-Control", "")
    sw_text = sw.get_data(as_text=True)
    assert "simhastha-2028-shell-v5" in sw_text
    assert "simhastha-2028-api-v2" in sw_text
    assert 'url.pathname === "/api/health"' in sw_text
    assert 'cache: "no-store"' in sw_text
    assert 'X-From-SW-Cache' in sw_text

    # All 4 modular Indian language locale packs must be served & precached.
    for locale_path in (
        "/js/locales/indo-aryan-1.js",
        "/js/locales/dravidian.js",
        "/js/locales/indo-aryan-2.js",
        "/js/locales/rtl-and-other.js",
    ):
        assert locale_path in sw_text
        assert client.get(locale_path).status_code == 200

    manifest = client.get("/manifest.json")
    assert manifest.status_code == 200
    assert "application/manifest+json" in manifest.headers.get(
        "Content-Type", ""
    )

    missing = client.get("/api/does-not-exist")
    assert missing.status_code == 404
    assert "error" in missing.get_json()
