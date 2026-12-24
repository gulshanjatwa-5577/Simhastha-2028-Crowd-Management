"""Authentication endpoints for Admin and Volunteer accounts."""

import logging

from flask import Blueprint, current_app, g, jsonify

from backend.auth import generate_auth_token, require_auth
from backend.models import User, db
from backend.validators import get_json_object, parse_non_empty_string

logger = logging.getLogger(__name__)
auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")


@auth_bp.post("/login")
def login():
    """Verify credentials and return a signed Bearer token."""
    data, err = get_json_object()
    if err:
        return jsonify({"error": err}), 400

    username, err = parse_non_empty_string(
        data.get("username"), "username", max_length=80
    )
    if err:
        return jsonify({"error": err}), 400

    password = data.get("password")
    if not isinstance(password, str) or not password:
        return jsonify({"error": "'password' is required."}), 400

    try:
        user = db.session.query(User).filter_by(username=username).first()
        if not user or not user.check_password(password):
            return jsonify({"error": "Invalid username or password."}), 401

        token = generate_auth_token(user)
        return jsonify(
            {
                "token": token,
                "token_type": "Bearer",
                "expires_in": current_app.config["AUTH_TOKEN_MAX_AGE_SECONDS"],
                "user": user.to_dict(),
            }
        ), 200
    except Exception:
        logger.exception("Unexpected error during login.")
        return jsonify({"error": "Unable to process login request."}), 500


@auth_bp.get("/me")
@require_auth
def get_current_user():
    """Return the authenticated user profile from the Bearer token."""
    return jsonify({"user": g.current_user.to_dict()}), 200
