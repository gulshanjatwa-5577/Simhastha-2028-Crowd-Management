"""Flask application factory for Ujjain Simhastha 2028 Crowd Management API.

Run locally from the repository root with::

    python -m backend.app
"""

import logging
import os

from flask import Flask, jsonify
from flask_cors import CORS

from backend.config import Config
from backend.models import db
from backend.routes import register_blueprints
from backend.seed import seed_database


def _register_error_handlers(app: Flask) -> None:
    """Return consistent JSON error payloads for standard HTTP errors."""

    @app.errorhandler(400)
    def bad_request(_error):
        return jsonify({"error": "Bad request."}), 400

    @app.errorhandler(401)
    def unauthorized(_error):
        return jsonify({"error": "Unauthorized."}), 401

    @app.errorhandler(403)
    def forbidden(_error):
        return jsonify({"error": "Forbidden."}), 403

    @app.errorhandler(404)
    def not_found(_error):
        return jsonify({"error": "Resource not found."}), 404

    @app.errorhandler(405)
    def method_not_allowed(_error):
        return jsonify({"error": "Method not allowed."}), 405

    @app.errorhandler(413)
    def payload_too_large(_error):
        return jsonify({"error": "Request payload too large."}), 413

    @app.errorhandler(500)
    def internal_server_error(_error):
        return jsonify({"error": "Internal server error."}), 500


def create_app(config_object=Config) -> Flask:
    """Create, configure, and initialize the Flask application."""
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    )

    config_object.validate()

    app = Flask(__name__)
    app.config.from_object(config_object)

    CORS(
        app,
        resources={
            r"/api/*": {
                "origins": app.config["CORS_ORIGINS"],
                "allow_headers": ["Content-Type", "Authorization", "X-API-Key"],
                "methods": ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
            }
        },
    )

    db.init_app(app)
    register_blueprints(app)
    _register_error_handlers(app)

    @app.get("/api/health")
    def health_check():
        """Simple liveness endpoint for monitoring and local verification."""
        return jsonify(
            {
                "status": "ok",
                "service": "Ujjain Simhastha 2028 Crowd Management API",
            }
        ), 200

    with app.app_context():
        db.create_all()
        seed_database(
            admin_default_password=app.config.get("ADMIN_DEFAULT_PASSWORD")
        )

    return app


app = create_app()

if __name__ == "__main__":
    host = os.getenv("FLASK_HOST", "127.0.0.1")
    port = int(os.getenv("FLASK_PORT", "5000"))
    app.run(host=host, port=port, debug=app.config["DEBUG"])
