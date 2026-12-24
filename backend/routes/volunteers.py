"""Volunteer network directory and assignment routes."""

import logging

from flask import Blueprint, jsonify
from sqlalchemy.exc import SQLAlchemyError

from backend.auth import require_admin
from backend.models import VALID_VOLUNTEER_STATUSES, VolunteerNetwork, db
from backend.validators import (
    get_json_object,
    parse_enum,
    parse_non_empty_string,
)

logger = logging.getLogger(__name__)
volunteers_bp = Blueprint("volunteers", __name__, url_prefix="/api/volunteers")


@volunteers_bp.get("")
def list_volunteers():
    """Publicly list deployed volunteers and active assignments."""
    try:
        volunteers = (
            db.session.query(VolunteerNetwork)
            .order_by(VolunteerNetwork.id.asc())
            .all()
        )
        return jsonify({"volunteers": [v.to_dict() for v in volunteers]}), 200
    except SQLAlchemyError:
        logger.exception("Database error while listing volunteers.")
        return jsonify({"error": "Unable to retrieve volunteers."}), 500


@volunteers_bp.post("")
@require_admin
def create_volunteer():
    """Add a new volunteer deployment record (Admin only)."""
    data, err = get_json_object()
    if err:
        return jsonify({"error": err}), 400

    name, err = parse_non_empty_string(data.get("name"), "name", max_length=120)
    if err:
        return jsonify({"error": err}), 400

    phone, err = parse_non_empty_string(
        data.get("phone"), "phone", max_length=32
    )
    if err:
        return jsonify({"error": err}), 400

    current_zone, err = parse_non_empty_string(
        data.get("current_zone"), "current_zone", max_length=120
    )
    if err:
        return jsonify({"error": err}), 400

    active_task, err = parse_non_empty_string(
        data.get("active_task"), "active_task", max_length=200
    )
    if err:
        return jsonify({"error": err}), 400

    status, err = parse_enum(
        data.get("status", "Active"), "status", VALID_VOLUNTEER_STATUSES
    )
    if err:
        return jsonify({"error": err}), 400

    try:
        volunteer = VolunteerNetwork(
            name=name,
            phone=phone,
            current_zone=current_zone,
            active_task=active_task,
            status=status,
        )
        db.session.add(volunteer)
        db.session.commit()
        return jsonify({"volunteer": volunteer.to_dict()}), 201
    except SQLAlchemyError:
        db.session.rollback()
        logger.exception("Database error while creating volunteer.")
        return jsonify({"error": "Unable to create volunteer record."}), 500


@volunteers_bp.patch("/<int:volunteer_id>")
@volunteers_bp.put("/<int:volunteer_id>")
@require_admin
def update_volunteer(volunteer_id: int):
    """Update a volunteer's zone, task, phone, or status (Admin only)."""
    data, err = get_json_object()
    if err:
        return jsonify({"error": err}), 400

    try:
        volunteer = db.session.get(VolunteerNetwork, volunteer_id)
        if not volunteer:
            return jsonify({"error": "Volunteer record not found."}), 404

        for field, max_len in (
            ("name", 120),
            ("phone", 32),
            ("current_zone", 120),
            ("active_task", 200),
        ):
            if field in data:
                val, err = parse_non_empty_string(
                    data[field], field, max_length=max_len
                )
                if err:
                    return jsonify({"error": err}), 400
                setattr(volunteer, field, val)

        if "status" in data:
            status, err = parse_enum(
                data["status"], "status", VALID_VOLUNTEER_STATUSES
            )
            if err:
                return jsonify({"error": err}), 400
            volunteer.status = status

        db.session.commit()
        return jsonify({"volunteer": volunteer.to_dict()}), 200
    except SQLAlchemyError:
        db.session.rollback()
        logger.exception("Database error while updating volunteer.")
        return jsonify({"error": "Unable to update volunteer record."}), 500


@volunteers_bp.delete("/<int:volunteer_id>")
@require_admin
def delete_volunteer(volunteer_id: int):
    """Remove a volunteer record (Admin only)."""
    try:
        volunteer = db.session.get(VolunteerNetwork, volunteer_id)
        if not volunteer:
            return jsonify({"error": "Volunteer record not found."}), 404

        db.session.delete(volunteer)
        db.session.commit()
        return jsonify({"message": "Volunteer record removed."}), 200
    except SQLAlchemyError:
        db.session.rollback()
        logger.exception("Database error while deleting volunteer.")
        return jsonify({"error": "Unable to delete volunteer record."}), 500
