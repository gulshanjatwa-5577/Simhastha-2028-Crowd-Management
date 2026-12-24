"""SQLAlchemy database models for Ujjain Simhastha 2028.

All timestamps are stored in UTC using timezone-aware ``datetime`` objects
and serialized as ISO-8601 strings.
"""

from datetime import datetime, timezone

from flask_sqlalchemy import SQLAlchemy
from werkzeug.security import check_password_hash, generate_password_hash

db = SQLAlchemy()

# Canonical enum-like constant sets used for API input validation.
VALID_ZONE_CATEGORIES = ("Ghat", "Temple")
VALID_USER_ROLES = ("Admin", "Volunteer")
VALID_SANITATION_TYPES = ("Toilet", "Water", "Medical")
VALID_SANITATION_STATUSES = ("Functional", "Needs Cleaning", "Empty")
VALID_LOST_FOUND_STATUSES = ("Missing", "Found")
VALID_VOLUNTEER_STATUSES = ("Active", "Standby", "Off Duty")
VALID_PARKING_STATUSES = ("Available", "Limited", "Full")
VALID_RIVER_ALERT_LEVELS = ("Safe", "Warning", "Danger")


def utc_now() -> datetime:
    """Return the current UTC timestamp."""
    return datetime.now(timezone.utc)


def calculate_zone_status(current_crowd: int, max_capacity: int) -> str:
    """Compute crowd safety status from occupancy percentage.

    Thresholds:
        - ``Green``  : strictly below 70%
        - ``Yellow`` : 70% to 90% inclusive
        - ``Red``    : strictly above 90%
    """
    if max_capacity <= 0:
        return "Green"
    percentage = (current_crowd / max_capacity) * 100
    if percentage > 90:
        return "Red"
    if percentage >= 70:
        return "Yellow"
    return "Green"


def calculate_parking_status(available_slots: int, total_capacity: int) -> str:
    """Compute parking status from remaining capacity."""
    if total_capacity <= 0 or available_slots <= 0:
        return "Full"
    ratio = available_slots / total_capacity
    if ratio <= 0.2:
        return "Limited"
    return "Available"


class Zone(db.Model):
    """Monitored ghat or temple crowd zone in Ujjain."""

    __tablename__ = "zones"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), unique=True, nullable=False)
    category = db.Column(db.String(32), nullable=False)
    lat = db.Column(db.Float, nullable=False)
    lng = db.Column(db.Float, nullable=False)
    current_crowd = db.Column(db.Integer, nullable=False, default=0)
    max_capacity = db.Column(db.Integer, nullable=False)
    status = db.Column(db.String(16), nullable=False, default="Green")
    updated_at = db.Column(
        db.DateTime(timezone=True),
        nullable=False,
        default=utc_now,
        onupdate=utc_now,
    )

    @property
    def crowd_percentage(self) -> float:
        """Return rounded occupancy percentage (0.0 when capacity <= 0)."""
        if self.max_capacity <= 0:
            return 0.0
        return round((self.current_crowd / self.max_capacity) * 100, 1)

    def recalculate_status(self) -> str:
        """Update and return ``self.status`` based on current occupancy."""
        self.status = calculate_zone_status(
            self.current_crowd, self.max_capacity
        )
        self.updated_at = utc_now()
        return self.status

    def to_dict(self) -> dict:
        """Serialize the zone for JSON API responses."""
        return {
            "id": self.id,
            "name": self.name,
            "category": self.category,
            "lat": self.lat,
            "lng": self.lng,
            "current_crowd": self.current_crowd,
            "max_capacity": self.max_capacity,
            "crowd_percentage": self.crowd_percentage,
            "status": self.status,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }


class User(db.Model):
    """Authenticated administrator or volunteer account."""

    __tablename__ = "users"

    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(80), unique=True, nullable=False)
    password_hash = db.Column(db.String(256), nullable=False)
    role = db.Column(db.String(32), nullable=False, default="Volunteer")
    created_at = db.Column(
        db.DateTime(timezone=True), nullable=False, default=utc_now
    )

    def set_password(self, raw_password: str) -> None:
        """Hash and store the user's password using Werkzeug."""
        self.password_hash = generate_password_hash(raw_password)

    def check_password(self, raw_password: str) -> bool:
        """Verify a plaintext password against the stored hash."""
        return check_password_hash(self.password_hash, raw_password)

    def to_dict(self) -> dict:
        """Serialize safe user fields (never exposes ``password_hash``)."""
        return {
            "id": self.id,
            "username": self.username,
            "role": self.role,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class SanitationPoint(db.Model):
    """Public sanitation, drinking water, or medical aid point."""

    __tablename__ = "sanitation_points"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(140), nullable=False)
    type = db.Column(db.String(32), nullable=False)
    lat = db.Column(db.Float, nullable=False)
    lng = db.Column(db.Float, nullable=False)
    status = db.Column(db.String(32), nullable=False, default="Functional")
    updated_at = db.Column(
        db.DateTime(timezone=True),
        nullable=False,
        default=utc_now,
        onupdate=utc_now,
    )

    def to_dict(self) -> dict:
        """Serialize the sanitation point for JSON API responses."""
        return {
            "id": self.id,
            "name": self.name,
            "type": self.type,
            "lat": self.lat,
            "lng": self.lng,
            "status": self.status,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }


class LostAndFound(db.Model):
    """Missing person report submitted with explicit guardian/reporter consent."""

    __tablename__ = "lost_and_found"

    id = db.Column(db.Integer, primary_key=True)
    person_name = db.Column(db.String(140), nullable=False)
    age = db.Column(db.Integer, nullable=True)
    last_seen = db.Column(db.String(200), nullable=False)
    description = db.Column(db.Text, nullable=True)
    photo_url = db.Column(db.String(500), nullable=True)
    consent_given = db.Column(db.Boolean, nullable=False, default=False)
    status = db.Column(db.String(32), nullable=False, default="Missing")
    created_at = db.Column(
        db.DateTime(timezone=True), nullable=False, default=utc_now
    )

    def to_dict(self) -> dict:
        """Serialize the lost-and-found report for JSON API responses."""
        return {
            "id": self.id,
            "person_name": self.person_name,
            "age": self.age,
            "last_seen": self.last_seen,
            "description": self.description,
            "photo_url": self.photo_url,
            "consent_given": self.consent_given,
            "status": self.status,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class VolunteerNetwork(db.Model):
    """On-ground volunteer deployment record."""

    __tablename__ = "volunteers_network"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), nullable=False)
    phone = db.Column(db.String(32), nullable=False)
    current_zone = db.Column(db.String(120), nullable=False)
    active_task = db.Column(db.String(200), nullable=False)
    status = db.Column(db.String(32), nullable=False, default="Active")

    def to_dict(self) -> dict:
        """Serialize the volunteer record for JSON API responses."""
        return {
            "id": self.id,
            "name": self.name,
            "phone": self.phone,
            "current_zone": self.current_zone,
            "active_task": self.active_task,
            "status": self.status,
        }


class ParkingSlot(db.Model):
    """Satellite parking facility and live slot availability."""

    __tablename__ = "parking_slots"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(140), unique=True, nullable=False)
    lat = db.Column(db.Float, nullable=False)
    lng = db.Column(db.Float, nullable=False)
    total_capacity = db.Column(db.Integer, nullable=False)
    available_slots = db.Column(db.Integer, nullable=False)
    status = db.Column(db.String(32), nullable=False, default="Available")

    def recalculate_status(self) -> str:
        """Update and return parking availability status."""
        self.status = calculate_parking_status(
            self.available_slots, self.total_capacity
        )
        return self.status

    def to_dict(self) -> dict:
        """Serialize the parking facility for JSON API responses."""
        return {
            "id": self.id,
            "name": self.name,
            "lat": self.lat,
            "lng": self.lng,
            "total_capacity": self.total_capacity,
            "available_slots": self.available_slots,
            "status": self.status,
        }


class RiverAlert(db.Model):
    """Shipra river water level and weather safety alert."""

    __tablename__ = "river_alerts"

    id = db.Column(db.Integer, primary_key=True)
    river_name = db.Column(db.String(80), nullable=False, default="Shipra")
    water_level_meters = db.Column(db.Float, nullable=False)
    weather_note = db.Column(db.String(300), nullable=True)
    alert_level = db.Column(db.String(32), nullable=False, default="Safe")
    updated_at = db.Column(
        db.DateTime(timezone=True),
        nullable=False,
        default=utc_now,
        onupdate=utc_now,
    )

    def to_dict(self) -> dict:
        """Serialize the river alert for JSON API responses."""
        return {
            "id": self.id,
            "river_name": self.river_name,
            "water_level_meters": self.water_level_meters,
            "weather_note": self.weather_note,
            "alert_level": self.alert_level,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }
