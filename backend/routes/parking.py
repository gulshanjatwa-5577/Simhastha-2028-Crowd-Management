"""Satellite parking slot listing and admin availability update routes."""

import logging

from flask import Blueprint, jsonify
from sqlalchemy.exc import IntegrityError, SQLAlchemyError

from backend.auth import require_admin
from backend.models import ParkingSlot, VALID_PARKING_STATUSES, db
from backend.validators import (
    get_json_object,
    parse_enum,
    parse_float,
    parse_non_empty_string,
    parse_non_negative_int,
    parse_positive_int,
)

logger = logging.getLogger(__name__)
parking_bp = Blueprint("parking", __name__, url_prefix="/api/parking")


@parking_bp.get("")
def list_parking_slots():
    """Publicly list all parking lots and remaining slot counts."""
    try:
        slots = db.session.query(ParkingSlot).order_by(ParkingSlot.id.asc()).all()
        return jsonify(
            {"parking_slots": [slot.to_dict() for slot in slots]}
        ), 200
    except SQLAlchemyError:
        logger.exception("Database error while listing parking slots.")
        return jsonify({"error": "Unable to retrieve parking slots."}), 500


@parking_bp.post("")
@require_admin
def create_parking_slot():
    """Create a new parking facility record (Admin only)."""
    data, err = get_json_object()
    if err:
        return jsonify({"error": err}), 400

    name, err = parse_non_empty_string(data.get("name"), "name", max_length=140)
    if err:
        return jsonify({"error": err}), 400

    lat, err = parse_float(data.get("lat"), "lat")
    if err:
        return jsonify({"error": err}), 400

    lng, err = parse_float(data.get("lng"), "lng")
    if err:
        return jsonify({"error": err}), 400

    total_capacity, err = parse_positive_int(
        data.get("total_capacity"), "total_capacity"
    )
    if err:
        return jsonify({"error": err}), 400

    available_slots, err = parse_non_negative_int(
        data.get("available_slots"), "available_slots"
    )
    if err:
        return jsonify({"error": err}), 400

    if available_slots > total_capacity:
        return jsonify(
            {"error": "'available_slots' cannot exceed 'total_capacity'."}
        ), 400

    try:
        slot = ParkingSlot(
            name=name,
            lat=lat,
            lng=lng,
            total_capacity=total_capacity,
            available_slots=available_slots,
        )
        if "status" in data:
            status, err = parse_enum(
                data["status"], "status", VALID_PARKING_STATUSES
            )
            if err:
                return jsonify({"error": err}), 400
            slot.status = status
        else:
            slot.recalculate_status()

        db.session.add(slot)
        db.session.commit()
        return jsonify({"parking_slot": slot.to_dict()}), 201
    except IntegrityError:
        db.session.rollback()
        return jsonify({"error": "Parking lot name already exists."}), 400
    except SQLAlchemyError:
        db.session.rollback()
        logger.exception("Database error while creating parking slot.")
        return jsonify({"error": "Unable to create parking slot."}), 500


@parking_bp.patch("/<int:slot_id>")
@parking_bp.put("/<int:slot_id>")
@require_admin
def update_parking_slot(slot_id: int):
    """Update available slots or status for a parking facility (Admin only)."""
    data, err = get_json_object()
    if err:
        return jsonify({"error": err}), 400

    try:
        slot = db.session.get(ParkingSlot, slot_id)
        if not slot:
            return jsonify({"error": "Parking slot not found."}), 404

        if "total_capacity" in data:
            total_capacity, err = parse_positive_int(
                data["total_capacity"], "total_capacity"
            )
            if err:
                return jsonify({"error": err}), 400
            slot.total_capacity = total_capacity

        if "available_slots" in data:
            available_slots, err = parse_non_negative_int(
                data["available_slots"], "available_slots"
            )
            if err:
                return jsonify({"error": err}), 400
            slot.available_slots = available_slots

        if slot.available_slots > slot.total_capacity:
            return jsonify(
                {"error": "'available_slots' cannot exceed 'total_capacity'."}
            ), 400

        if "status" in data:
            status, err = parse_enum(
                data["status"], "status", VALID_PARKING_STATUSES
            )
            if err:
                return jsonify({"error": err}), 400
            slot.status = status
        else:
            slot.recalculate_status()

        db.session.commit()
        return jsonify({"parking_slot": slot.to_dict()}), 200
    except SQLAlchemyError:
        db.session.rollback()
        logger.exception("Database error while updating parking slot.")
        return jsonify({"error": "Unable to update parking slot."}), 500
