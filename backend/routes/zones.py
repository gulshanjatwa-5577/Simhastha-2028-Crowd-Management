"""Crowd zone listing, CCTV ingestion, and Admin simulation routes."""

import logging

from flask import Blueprint, jsonify
from sqlalchemy.exc import SQLAlchemyError

from backend.auth import require_admin, require_api_key
from backend.models import Zone, db
from backend.validators import (
    get_json_object,
    parse_non_negative_int,
    parse_positive_int,
)

logger = logging.getLogger(__name__)
zones_bp = Blueprint("zones", __name__, url_prefix="/api")


def _apply_crowd_update() -> tuple[dict, int]:
    """Validate payload and update a zone's live crowd count.

    Shared by both the API-key-protected CCTV feed route and the
    admin-auth-protected simulation route so validation stays identical.
    """
    data, err = get_json_object()
    if err:
        return {"error": err}, 400

    zone_id, err = parse_positive_int(data.get("zone_id"), "zone_id")
    if err:
        return {"error": err}, 400

    current_crowd, err = parse_non_negative_int(
        data.get("current_crowd"), "current_crowd"
    )
    if err:
        return {"error": err}, 400

    try:
        zone = db.session.get(Zone, zone_id)
        if not zone:
            return {"error": f"Zone with id {zone_id} not found."}, 404

        zone.current_crowd = current_crowd
        zone.recalculate_status()
        db.session.commit()

        return {
            "message": "Crowd count updated successfully.",
            "zone": zone.to_dict(),
        }, 200
    except SQLAlchemyError:
        db.session.rollback()
        logger.exception("Database error while updating crowd count.")
        return {"error": "Database error while updating crowd count."}, 500


@zones_bp.get("/zones")
def list_zones():
    """Return all Ujjain zones with occupancy percentages and summary counts."""
    try:
        zones = db.session.query(Zone).order_by(Zone.id.asc()).all()
        summary = {
            "total_zones": len(zones),
            "green": sum(1 for z in zones if z.status == "Green"),
            "yellow": sum(1 for z in zones if z.status == "Yellow"),
            "red": sum(1 for z in zones if z.status == "Red"),
            "total_crowd": sum(z.current_crowd for z in zones),
            "total_capacity": sum(z.max_capacity for z in zones),
        }
        return jsonify(
            {
                "zones": [zone.to_dict() for zone in zones],
                "summary": summary,
            }
        ), 200
    except SQLAlchemyError:
        logger.exception("Database error while fetching zones.")
        return jsonify({"error": "Unable to retrieve zones."}), 500


@zones_bp.post("/crowd-update")
@require_api_key
def crowd_update():
    """Update crowd count from CCTV analytics (protected by X-API-Key)."""
    body, status_code = _apply_crowd_update()
    return jsonify(body), status_code


@zones_bp.post("/admin/simulate-crowd")
@require_admin
def admin_simulate_crowd():
    """Allow authenticated Admins to simulate crowd counts without API key."""
    body, status_code = _apply_crowd_update()
    return jsonify(body), status_code
