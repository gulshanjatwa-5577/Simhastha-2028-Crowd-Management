"""Integration tests for Lost & Found, Sanitation, Parking, Volunteers, River Alerts, and seeding."""

from backend.models import (
    ParkingSlot,
    RiverAlert,
    SanitationPoint,
    User,
    VolunteerNetwork,
    Zone,
    db,
)
from backend.seed import seed_database


def test_lost_and_found_consent_and_admin_update(client, admin_headers):
    """Lost & Found enforces consent_given=true and protects status updates."""
    # Missing or false consent -> 400
    for bad_consent in (False, "true", 1, None):
        resp = client.post(
            "/api/lost-found",
            json={
                "person_name": "Demo Pilgrim",
                "last_seen": "Ram Ghat",
                "consent_given": bad_consent,
            },
        )
        assert resp.status_code == 400

    # Valid report with explicit boolean consent -> 201
    created = client.post(
        "/api/lost-found",
        json={
            "person_name": "Ramesh Kulkarni",
            "age": 62,
            "last_seen": "Ram Ghat North",
            "description": "White kurta",
            "consent_given": True,
        },
    )
    assert created.status_code == 201
    report_id = created.get_json()["report"]["id"]
    assert created.get_json()["report"]["status"] == "Missing"

    # Unauthenticated PATCH -> 401
    assert (
        client.patch(f"/api/lost-found/{report_id}", json={"status": "Found"})
        .status_code
        == 401
    )

    # Admin toggles Missing -> Found -> Missing
    found = client.patch(
        f"/api/lost-found/{report_id}",
        json={"status": "Found"},
        headers=admin_headers,
    )
    assert found.status_code == 200
    assert found.get_json()["report"]["status"] == "Found"

    listed = client.get("/api/lost-found")
    assert listed.status_code == 200
    assert listed.get_json()["reports"][0]["status"] == "Found"


def test_sanitation_endpoints(client, admin_headers):
    """Public GET works; writes require Admin and persist updates."""
    listed = client.get("/api/sanitation")
    assert listed.status_code == 200
    points = listed.get_json()["sanitation_points"]
    assert len(points) == 5

    # Unauthenticated write -> 401
    assert (
        client.post(
            "/api/sanitation",
            json={
                "name": "Unauth Point",
                "type": "Water",
                "lat": 23.18,
                "lng": 75.76,
            },
        ).status_code
        == 401
    )
    assert (
        client.patch(
            f"/api/sanitation/{points[0]['id']}",
            json={"status": "Empty"},
        ).status_code
        == 401
    )

    # Admin creates and updates a sanitation point
    created = client.post(
        "/api/sanitation",
        json={
            "name": "Mahakal Gate Water Tank",
            "type": "Water",
            "lat": 23.1829,
            "lng": 75.7685,
            "status": "Functional",
        },
        headers=admin_headers,
    )
    assert created.status_code == 201
    pid = created.get_json()["sanitation_point"]["id"]

    updated = client.patch(
        f"/api/sanitation/{pid}",
        json={"status": "Needs Cleaning"},
        headers=admin_headers,
    )
    assert updated.status_code == 200
    assert updated.get_json()["sanitation_point"]["status"] == "Needs Cleaning"


def test_parking_endpoints_and_auto_status(client, admin_headers):
    """Parking PATCH requires Admin, validates capacity, and recalculates status."""
    listed = client.get("/api/parking")
    assert listed.status_code == 200
    slot = listed.get_json()["parking_slots"][0]

    assert (
        client.patch(
            f"/api/parking/{slot['id']}", json={"available_slots": 0}
        ).status_code
        == 401
    )

    # Exceeding total_capacity -> 400
    too_many = client.patch(
        f"/api/parking/{slot['id']}",
        json={"available_slots": slot["total_capacity"] + 1},
        headers=admin_headers,
    )
    assert too_many.status_code == 400

    # Zero slots -> auto status Full
    full = client.patch(
        f"/api/parking/{slot['id']}",
        json={"available_slots": 0},
        headers=admin_headers,
    )
    assert full.status_code == 200
    assert full.get_json()["parking_slot"]["status"] == "Full"

    # 10% free -> auto status Limited
    limited = client.patch(
        f"/api/parking/{slot['id']}",
        json={"available_slots": int(slot["total_capacity"] * 0.1)},
        headers=admin_headers,
    )
    assert limited.status_code == 200
    assert limited.get_json()["parking_slot"]["status"] == "Limited"


def test_volunteers_full_crud(client, admin_headers):
    """Volunteers support public GET and Admin POST -> PATCH -> DELETE."""
    assert client.get("/api/volunteers").status_code == 200
    assert (
        client.post(
            "/api/volunteers",
            json={
                "name": "No Auth",
                "phone": "+91-90000-11111",
                "current_zone": "Ram Ghat",
                "active_task": "Gate check",
            },
        ).status_code
        == 401
    )

    created = client.post(
        "/api/volunteers",
        json={
            "name": "Priya Verma",
            "phone": "+91-90000-22222",
            "current_zone": "Narsing Ghat",
            "active_task": "Crowd guidance",
            "status": "Active",
        },
        headers=admin_headers,
    )
    assert created.status_code == 201
    vid = created.get_json()["volunteer"]["id"]

    updated = client.patch(
        f"/api/volunteers/{vid}",
        json={"active_task": "Medical escort", "status": "Standby"},
        headers=admin_headers,
    )
    assert updated.status_code == 200
    vol = updated.get_json()["volunteer"]
    assert vol["active_task"] == "Medical escort"
    assert vol["status"] == "Standby"

    assert client.delete(f"/api/volunteers/{vid}").status_code == 401

    deleted = client.delete(f"/api/volunteers/{vid}", headers=admin_headers)
    assert deleted.status_code == 200

    missing = client.delete(f"/api/volunteers/{vid}", headers=admin_headers)
    assert missing.status_code == 404


def test_river_alerts_endpoints(client, admin_headers):
    """River alerts allow public GET and Admin-protected updates."""
    listed = client.get("/api/river-alerts")
    assert listed.status_code == 200
    alert = listed.get_json()["river_alerts"][0]
    assert alert["river_name"] == "Shipra"
    assert alert["alert_level"] == "Safe"

    assert (
        client.patch(
            f"/api/river-alerts/{alert['id']}",
            json={"alert_level": "Danger"},
        ).status_code
        == 401
    )

    updated = client.patch(
        f"/api/river-alerts/{alert['id']}",
        json={
            "water_level_meters": 3.1,
            "alert_level": "Warning",
            "weather_note": "Heavy upstream rainfall.",
        },
        headers=admin_headers,
    )
    assert updated.status_code == 200
    new_alert = updated.get_json()["river_alert"]
    assert new_alert["water_level_meters"] == 3.1
    assert new_alert["alert_level"] == "Warning"
    assert new_alert["weather_note"] == "Heavy upstream rainfall."


def test_seed_database_is_idempotent(app):
    """Running seed_database() repeatedly never duplicates records."""
    with app.app_context():
        before = (
            db.session.query(Zone).count(),
            db.session.query(User).filter_by(username="admin").count(),
            db.session.query(SanitationPoint).count(),
            db.session.query(ParkingSlot).count(),
            db.session.query(VolunteerNetwork).count(),
            db.session.query(RiverAlert).count(),
        )

        # Call seed_database twice more with the same dummy password.
        seed_database(admin_default_password="pytest-dummy-admin-password")
        seed_database(admin_default_password="pytest-dummy-admin-password")

        after = (
            db.session.query(Zone).count(),
            db.session.query(User).filter_by(username="admin").count(),
            db.session.query(SanitationPoint).count(),
            db.session.query(ParkingSlot).count(),
            db.session.query(VolunteerNetwork).count(),
            db.session.query(RiverAlert).count(),
        )

        assert before == after
        assert after[0] == 5  # 5 Ujjain zones
        assert after[1] == 1  # exactly 1 admin user
