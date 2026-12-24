"""Shipra river water-level and weather safety alert routes."""

import logging

from flask import Blueprint, jsonify
from sqlalchemy.exc import SQLAlchemyError

from backend.auth import require_admin
from backend.models import RiverAlert, VALID_RIVER_ALERT_LEVELS, db, utc_now
from backend.validators import (
    get_json_object,
    parse_enum,
    parse_float,
    parse_non_empty_string,
)

logger = logging.getLogger(__name__)
river_alerts_bp = Blueprint(
    "river_alerts", __name__, url_prefix="/api/river-alerts"
)


@river_alerts_bp.get("")
def list_river_alerts():
    """Publicly list Shipra river safety alerts (newest first)."""
    try:
        alerts = (
            db.session.query(RiverAlert)
            .order_by(RiverAlert.updated_at.desc(), RiverAlert.id.desc())
            .all()
        )
        return jsonify(
            {"river_alerts": [alert.to_dict() for alert in alerts]}
        ), 200
    except SQLAlchemyError:
        logger.exception("Database error while listing river alerts.")
        return jsonify({"error": "Unable to retrieve river alerts."}), 500


@river_alerts_bp.post("")
@require_admin
def create_river_alert():
    """Create a new river alert record (Admin only)."""
    data, err = get_json_object()
    if err:
        return jsonify({"error": err}), 400

    river_name, err = parse_non_empty_string(
        data.get("river_name", "Shipra"), "river_name", max_length=80
    )
    if err:
        return jsonify({"error": err}), 400

    water_level, err = parse_float(
        data.get("water_level_meters"), "water_level_meters"
    )
    if err or water_level < 0:
        return jsonify(
            {"error": "'water_level_meters' must be a non-negative number."}
        ), 400

    alert_level, err = parse_enum(
        data.get("alert_level", "Safe"), "alert_level", VALID_RIVER_ALERT_LEVELS
    )
    if err:
        return jsonify({"error": err}), 400

    weather_note = data.get("weather_note")
    if weather_note is not None:
        if not isinstance(weather_note, str) or len(weather_note) > 300:
            return jsonify(
                {"error": "'weather_note' must be a string up to 300 chars."}
            ), 400
        weather_note = weather_note.strip() or None

    try:
        alert = RiverAlert(
            river_name=river_name,
            water_level_meters=water_level,
            weather_note=weather_note,
            alert_level=alert_level,
        )
        db.session.add(alert)
        db.session.commit()
        return jsonify({"river_alert": alert.to_dict()}), 201
    except SQLAlchemyError:
        db.session.rollback()
        logger.exception("Database error while creating river alert.")
        return jsonify({"error": "Unable to create river alert."}), 500


@river_alerts_bp.patch("/<int:alert_id>")
@river_alerts_bp.put("/<int:alert_id>")
@require_admin
def update_river_alert(alert_id: int):
    """Update an existing Shipra river alert (Admin only)."""
    data, err = get_json_object()
    if err:
        return jsonify({"error": err}), 400

    try:
        alert = db.session.get(RiverAlert, alert_id)
        if not alert:
            return jsonify({"error": "River alert not found."}), 404

        if "river_name" in data:
            river_name, err = parse_non_empty_string(
                data["river_name"], "river_name", max_length=80
            )
            if err:
                return jsonify({"error": err}), 400
            alert.river_name = river_name

        if "water_level_meters" in data:
            water_level, err = parse_float(
                data["water_level_meters"], "water_level_meters"
            )
            if err or water_level < 0:
                return jsonify(
                    {
                        "error": (
                            "'water_level_meters' must be a "
                            "non-negative number."
                        )
                    }
                ), 400
            alert.water_level_meters = water_level

        if "alert_level" in data:
            alert_level, err = parse_enum(
                data["alert_level"], "alert_level", VALID_RIVER_ALERT_LEVELS
            )
            if err:
                return jsonify({"error": err}), 400
            alert.alert_level = alert_level

        if "weather_note" in data:
            weather_note = data["weather_note"]
            if weather_note is not None:
                if not isinstance(weather_note, str) or len(weather_note) > 300:
                    return jsonify(
                        {
                            "error": (
                                "'weather_note' must be a string "
                                "up to 300 chars."
                            )
                        }
                    ), 400
                weather_note = weather_note.strip() or None
            alert.weather_note = weather_note

        alert.updated_at = utc_now()
        db.session.commit()
        return jsonify({"river_alert": alert.to_dict()}), 200
    except SQLAlchemyError:
        db.session.rollback()
        logger.exception("Database error while updating river alert.")
        return jsonify({"error": "Unable to update river alert."}), 500
