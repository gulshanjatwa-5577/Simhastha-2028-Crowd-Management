"""Sanitation, drinking water, and medical point API routes."""

import logging

from flask import Blueprint, jsonify
from sqlalchemy.exc import SQLAlchemyError

from backend.auth import require_admin
from backend.models import (
    SanitationPoint,
    VALID_SANITATION_STATUSES,
    VALID_SANITATION_TYPES,
    db,
    utc_now,
)
from backend.validators import (
    get_json_object,
    parse_enum,
    parse_float,
    parse_non_empty_string,
)

logger = logging.getLogger(__name__)
sanitation_bp = Blueprint("sanitation", __name__, url_prefix="/api/sanitation")


@sanitation_bp.get("")
def list_sanitation_points():
    """Publicly list all sanitation, water, and medical points."""
    try:
        points = (
            db.session.query(SanitationPoint)
            .order_by(SanitationPoint.id.asc())
            .all()
        )
        return jsonify(
            {"sanitation_points": [point.to_dict() for point in points]}
        ), 200
    except SQLAlchemyError:
        logger.exception("Database error while listing sanitation points.")
        return jsonify({"error": "Unable to retrieve sanitation points."}), 500


@sanitation_bp.post("")
@require_admin
def create_sanitation_point():
    """Create a new sanitation/water/medical point (Admin only)."""
    data, err = get_json_object()
    if err:
        return jsonify({"error": err}), 400

    name, err = parse_non_empty_string(data.get("name"), "name", max_length=140)
    if err:
        return jsonify({"error": err}), 400

    point_type, err = parse_enum(
        data.get("type"), "type", VALID_SANITATION_TYPES
    )
    if err:
        return jsonify({"error": err}), 400

    lat, err = parse_float(data.get("lat"), "lat")
    if err:
        return jsonify({"error": err}), 400

    lng, err = parse_float(data.get("lng"), "lng")
    if err:
        return jsonify({"error": err}), 400

    status = data.get("status", "Functional")
    status, err = parse_enum(status, "status", VALID_SANITATION_STATUSES)
    if err:
        return jsonify({"error": err}), 400

    try:
        point = SanitationPoint(
            name=name,
            type=point_type,
            lat=lat,
            lng=lng,
            status=status,
        )
        db.session.add(point)
        db.session.commit()
        return jsonify({"sanitation_point": point.to_dict()}), 201
    except SQLAlchemyError:
        db.session.rollback()
        logger.exception("Database error while creating sanitation point.")
        return jsonify({"error": "Unable to create sanitation point."}), 500


@sanitation_bp.patch("/<int:point_id>")
@sanitation_bp.put("/<int:point_id>")
@require_admin
def update_sanitation_point(point_id: int):
    """Update a sanitation point's details or status (Admin only)."""
    data, err = get_json_object()
    if err:
        return jsonify({"error": err}), 400

    try:
        point = db.session.get(SanitationPoint, point_id)
        if not point:
            return jsonify({"error": "Sanitation point not found."}), 404

        if "name" in data:
            name, err = parse_non_empty_string(
                data["name"], "name", max_length=140
            )
            if err:
                return jsonify({"error": err}), 400
            point.name = name

        if "type" in data:
            point_type, err = parse_enum(
                data["type"], "type", VALID_SANITATION_TYPES
            )
            if err:
                return jsonify({"error": err}), 400
            point.type = point_type

        if "status" in data:
            status, err = parse_enum(
                data["status"], "status", VALID_SANITATION_STATUSES
            )
            if err:
                return jsonify({"error": err}), 400
            point.status = status

        if "lat" in data:
            lat, err = parse_float(data["lat"], "lat")
            if err:
                return jsonify({"error": err}), 400
            point.lat = lat

        if "lng" in data:
            lng, err = parse_float(data["lng"], "lng")
            if err:
                return jsonify({"error": err}), 400
            point.lng = lng

        point.updated_at = utc_now()
        db.session.commit()
        return jsonify({"sanitation_point": point.to_dict()}), 200
    except SQLAlchemyError:
        db.session.rollback()
        logger.exception("Database error while updating sanitation point.")
        return jsonify({"error": "Unable to update sanitation point."}), 500
