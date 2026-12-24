"""Lost-and-Found reporting routes with mandatory consent check."""

import logging

from flask import Blueprint, jsonify
from sqlalchemy.exc import SQLAlchemyError

from backend.auth import require_admin
from backend.models import LostAndFound, VALID_LOST_FOUND_STATUSES, db
from backend.validators import (
    get_json_object,
    parse_enum,
    parse_non_empty_string,
    parse_non_negative_int,
)

logger = logging.getLogger(__name__)
lost_found_bp = Blueprint("lost_found", __name__, url_prefix="/api/lost-found")


@lost_found_bp.get("")
def list_reports():
    """Publicly list consented lost-and-found reports (newest first)."""
    try:
        reports = (
            db.session.query(LostAndFound)
            .filter_by(consent_given=True)
            .order_by(LostAndFound.created_at.desc())
            .all()
        )
        return jsonify(
            {"reports": [report.to_dict() for report in reports]}
        ), 200
    except SQLAlchemyError:
        logger.exception("Database error while listing lost-and-found reports.")
        return jsonify({"error": "Unable to retrieve reports."}), 500


@lost_found_bp.post("")
def create_report():
    """Submit a new missing-person report (requires ``consent_given=true``)."""
    data, err = get_json_object()
    if err:
        return jsonify({"error": err}), 400

    # Strict boolean check: only literal JSON true is accepted as consent.
    if data.get("consent_given") is not True:
        return jsonify(
            {
                "error": (
                    "Explicit consent ('consent_given': true) is required "
                    "to publish a lost-and-found report."
                )
            }
        ), 400

    person_name, err = parse_non_empty_string(
        data.get("person_name"), "person_name", max_length=140
    )
    if err:
        return jsonify({"error": err}), 400

    last_seen, err = parse_non_empty_string(
        data.get("last_seen"), "last_seen", max_length=200
    )
    if err:
        return jsonify({"error": err}), 400

    age = None
    if data.get("age") is not None:
        age, err = parse_non_negative_int(data.get("age"), "age")
        if err or age > 130:
            return jsonify(
                {"error": "'age' must be an integer between 0 and 130."}
            ), 400

    description = data.get("description")
    if description is not None and not isinstance(description, str):
        return jsonify({"error": "'description' must be a string."}), 400

    photo_url = data.get("photo_url")
    if photo_url is not None:
        if not isinstance(photo_url, str) or len(photo_url) > 500:
            return jsonify(
                {"error": "'photo_url' must be a string up to 500 characters."}
            ), 400
        photo_url = photo_url.strip() or None

    try:
        report = LostAndFound(
            person_name=person_name,
            age=age,
            last_seen=last_seen,
            description=description.strip() if description else None,
            photo_url=photo_url,
            consent_given=True,
            status="Missing",
        )
        db.session.add(report)
        db.session.commit()
        return jsonify({"report": report.to_dict()}), 201
    except SQLAlchemyError:
        db.session.rollback()
        logger.exception("Database error while creating lost-and-found report.")
        return jsonify({"error": "Unable to submit report."}), 500


@lost_found_bp.patch("/<int:report_id>")
@lost_found_bp.put("/<int:report_id>")
@require_admin
def update_report_status(report_id: int):
    """Update a report's status (Missing/Found) — Admin only."""
    data, err = get_json_object()
    if err:
        return jsonify({"error": err}), 400

    status, err = parse_enum(
        data.get("status"), "status", VALID_LOST_FOUND_STATUSES
    )
    if err:
        return jsonify({"error": err}), 400

    try:
        report = db.session.get(LostAndFound, report_id)
        if not report:
            return jsonify({"error": "Report not found."}), 404

        report.status = status
        db.session.commit()
        return jsonify({"report": report.to_dict()}), 200
    except SQLAlchemyError:
        db.session.rollback()
        logger.exception("Database error while updating lost-and-found report.")
        return jsonify({"error": "Unable to update report."}), 500
