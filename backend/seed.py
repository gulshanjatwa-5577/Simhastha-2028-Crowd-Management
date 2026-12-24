"""Idempotent database seed routines for Ujjain Simhastha 2028.

Running ``seed_database()`` multiple times will never duplicate existing
records or overwrite live operator updates.
"""

import logging

from backend.models import (
    ParkingSlot,
    RiverAlert,
    SanitationPoint,
    User,
    VolunteerNetwork,
    Zone,
    calculate_parking_status,
    calculate_zone_status,
    db,
)

logger = logging.getLogger(__name__)

# Real-world coordinates for major Simhastha 2028 ghats and temples in Ujjain.
SEED_ZONES = [
    {
        "name": "Ram Ghat",
        "category": "Ghat",
        "lat": 23.1828,
        "lng": 75.7647,
        "current_crowd": 4100,
        "max_capacity": 5000,
    },
    {
        "name": "Triveni Ghat",
        "category": "Ghat",
        "lat": 23.1419,
        "lng": 75.7867,
        "current_crowd": 1800,
        "max_capacity": 4000,
    },
    {
        "name": "Dutt Akhada",
        "category": "Ghat",
        "lat": 23.1835,
        "lng": 75.7615,
        "current_crowd": 2820,
        "max_capacity": 3000,
    },
    {
        "name": "Narsing Ghat",
        "category": "Ghat",
        "lat": 23.1806,
        "lng": 75.7640,
        "current_crowd": 1650,
        "max_capacity": 3000,
    },
    {
        "name": "Mahakal Lok",
        "category": "Temple",
        "lat": 23.1828,
        "lng": 75.7682,
        "current_crowd": 5920,
        "max_capacity": 8000,
    },
]

SEED_SANITATION_POINTS = [
    {
        "name": "Ram Ghat North Bio-Toilet Block",
        "type": "Toilet",
        "lat": 23.1834,
        "lng": 75.7649,
        "status": "Functional",
    },
    {
        "name": "Ram Ghat Drinking Water Kiosk",
        "type": "Water",
        "lat": 23.1824,
        "lng": 75.7652,
        "status": "Functional",
    },
    {
        "name": "Ram Ghat First-Aid Post",
        "type": "Medical",
        "lat": 23.1826,
        "lng": 75.7658,
        "status": "Functional",
    },
    {
        "name": "Triveni Ghat Mobile Toilet Unit",
        "type": "Toilet",
        "lat": 23.1423,
        "lng": 75.7862,
        "status": "Needs Cleaning",
    },
    {
        "name": "Triveni Ghat Drinking Water Station",
        "type": "Water",
        "lat": 23.1415,
        "lng": 75.7871,
        "status": "Functional",
    },
]

SEED_PARKING_SLOTS = [
    {
        "name": "Harsiddhi Zone Satellite Parking",
        "lat": 23.1802,
        "lng": 75.7695,
        "total_capacity": 400,
        "available_slots": 135,
    },
    {
        "name": "Triveni Bypass Parking Lot",
        "lat": 23.1438,
        "lng": 75.7901,
        "total_capacity": 600,
        "available_slots": 420,
    },
]

SEED_VOLUNTEERS = [
    {
        "name": "Aarav Sharma",
        "phone": "+91-90000-00001",
        "current_zone": "Ram Ghat",
        "active_task": "Queue guidance and barricade monitoring",
        "status": "Active",
    },
    {
        "name": "Meera Joshi",
        "phone": "+91-90000-00002",
        "current_zone": "Triveni Ghat",
        "active_task": "Help desk and senior-citizen assistance",
        "status": "Active",
    },
]


def seed_database(admin_default_password: str | None = None) -> None:
    """Seed initial Ujjain Simhastha 2028 records if tables are empty."""
    # Seed zones individually by name so partial DBs still stay complete.
    existing_zone_names = {
        name for (name,) in db.session.query(Zone.name).all()
    }
    for entry in SEED_ZONES:
        if entry["name"] not in existing_zone_names:
            zone = Zone(
                name=entry["name"],
                category=entry["category"],
                lat=entry["lat"],
                lng=entry["lng"],
                current_crowd=entry["current_crowd"],
                max_capacity=entry["max_capacity"],
                status=calculate_zone_status(
                    entry["current_crowd"], entry["max_capacity"]
                ),
            )
            db.session.add(zone)

    # Seed one demo Admin account strictly from ADMIN_DEFAULT_PASSWORD.
    admin_user = db.session.query(User).filter_by(username="admin").first()
    if not admin_user:
        if admin_default_password:
            admin = User(username="admin", role="Admin")
            admin.set_password(admin_default_password)
            db.session.add(admin)
        else:
            logger.warning(
                "ADMIN_DEFAULT_PASSWORD is not set; skipping demo admin seed."
            )

    if db.session.query(SanitationPoint).count() == 0:
        for entry in SEED_SANITATION_POINTS:
            db.session.add(SanitationPoint(**entry))

    if db.session.query(ParkingSlot).count() == 0:
        for entry in SEED_PARKING_SLOTS:
            slot = ParkingSlot(
                **entry,
                status=calculate_parking_status(
                    entry["available_slots"], entry["total_capacity"]
                ),
            )
            db.session.add(slot)

    if db.session.query(VolunteerNetwork).count() == 0:
        for entry in SEED_VOLUNTEERS:
            db.session.add(VolunteerNetwork(**entry))

    if db.session.query(RiverAlert).count() == 0:
        db.session.add(
            RiverAlert(
                river_name="Shipra",
                water_level_meters=1.4,
                weather_note="Clear sky; normal flow at all bathing ghats.",
                alert_level="Safe",
            )
        )

    db.session.commit()
