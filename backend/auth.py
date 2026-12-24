"""Authentication helpers and route protection decorators.

Uses ``itsdangerous.URLSafeTimedSerializer`` to issue tamper-proof signed
tokens backed by ``SECRET_KEY`` and ``hmac.compare_digest`` for constant-time
verification of the CCTV ``X-API-Key`` header.
"""

from functools import wraps
import hmac

from flask import current_app, g, jsonify, request
from itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer

from backend.models import User, db

TOKEN_SALT = "simhastha-2028-auth-token"


def _get_serializer() -> URLSafeTimedSerializer:
    """Create a timed serializer bound to the app's SECRET_KEY."""
    secret_key = current_app.config.get("SECRET_KEY")
    if not secret_key:
        raise RuntimeError("SECRET_KEY is not configured.")
    return URLSafeTimedSerializer(secret_key, salt=TOKEN_SALT)


def generate_auth_token(user: User) -> str:
    """Issue a signed auth token encoding user identity and role."""
    serializer = _get_serializer()
    return serializer.dumps(
        {
            "user_id": user.id,
            "username": user.username,
            "role": user.role,
        }
    )


def verify_auth_token(token: str) -> dict | None:
    """Verify a signed token and return its payload, or ``None`` if invalid."""
    serializer = _get_serializer()
    max_age = current_app.config.get("AUTH_TOKEN_MAX_AGE_SECONDS", 28800)
    try:
        return serializer.loads(token, max_age=max_age)
    except (BadSignature, SignatureExpired):
        return None


def _extract_bearer_token() -> str | None:
    """Read the Bearer token from the HTTP Authorization header."""
    auth_header = request.headers.get("Authorization", "").strip()
    if not auth_header:
        return None
    parts = auth_header.split(None, 1)
    if len(parts) != 2 or parts[0].lower() != "bearer":
        return None
    return parts[1].strip() or None


def require_auth(fn):
    """Require a valid signed Bearer token and attach ``g.current_user``."""

    @wraps(fn)
    def wrapper(*args, **kwargs):
        token = _extract_bearer_token()
        if not token:
            return jsonify({"error": "Authentication token required."}), 401

        payload = verify_auth_token(token)
        if not payload or "user_id" not in payload:
            return jsonify({"error": "Invalid or expired auth token."}), 401

        user = db.session.get(User, payload["user_id"])
        if not user:
            return jsonify({"error": "Account no longer exists."}), 401

        g.current_user = user
        return fn(*args, **kwargs)

    return wrapper


def require_admin(fn):
    """Require an authenticated user whose role is ``Admin``."""

    @wraps(fn)
    @require_auth
    def wrapper(*args, **kwargs):
        if g.current_user.role != "Admin":
            return jsonify({"error": "Admin privileges required."}), 403
        return fn(*args, **kwargs)

    return wrapper


def require_api_key(fn):
    """Protect machine-to-machine endpoints using the ``X-API-Key`` header."""

    @wraps(fn)
    def wrapper(*args, **kwargs):
        expected_key = current_app.config.get("CCTV_API_KEY")
        if not expected_key:
            return jsonify(
                {"error": "CCTV_API_KEY is not configured on the server."}
            ), 500

        provided_key = request.headers.get("X-API-Key", "")
        if not provided_key or not hmac.compare_digest(
            provided_key, expected_key
        ):
            return jsonify({"error": "Invalid or missing X-API-Key."}), 401

        return fn(*args, **kwargs)

    return wrapper
