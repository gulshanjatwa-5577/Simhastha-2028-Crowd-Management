"""Flask application factory for Ujjain Simhastha 2028 Crowd Management API.

Run locally from the repository root with::

    python -m backend.app
"""

import logging
import os

from flask import Flask, jsonify, make_response, send_from_directory
from flask_cors import CORS

from backend.config import BASE_DIR, Config
from backend.models import db
from backend.routes import register_blueprints
from backend.seed import seed_database

FRONTEND_DIR = BASE_DIR / "frontend"
ASSETS_DIR = BASE_DIR / "assets"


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

    # --- Same-origin PWA & static asset serving ---

    @app.get("/")
    def serve_pilgrim_app():
        """Serve the Pilgrim mobile-first offline PWA entry page."""
        return send_from_directory(FRONTEND_DIR, "index.html")

    @app.get("/admin")
    @app.get("/admin.html")
    def serve_admin_portal():
        """Serve the Admin Control Portal page (placeholder in Step 3A)."""
        return send_from_directory(FRONTEND_DIR, "admin.html")

    @app.get("/manifest.json")
    def serve_manifest():
        """Serve the Web App Manifest with the standard MIME type."""
        response = make_response(
            send_from_directory(
                FRONTEND_DIR,
                "manifest.json",
                mimetype="application/manifest+json",
            )
        )
        response.headers["Cache-Control"] = "no-cache"
        return response

    @app.get("/sw.js")
    def serve_service_worker():
        """Serve the Service Worker at root scope without aggressive caching."""
        response = make_response(
            send_from_directory(
                FRONTEND_DIR,
                "sw.js",
                mimetype="application/javascript",
            )
        )
        response.headers["Service-Worker-Allowed"] = "/"
        response.headers["Cache-Control"] = "no-cache"
        return response

    @app.get("/assets/<path:filename>")
    def serve_assets(filename: str):
        """Serve shared branding assets from the repository assets/ folder."""
        return send_from_directory(ASSETS_DIR, filename)

    @app.get("/css/<path:filename>")
    def serve_css(filename: str):
        """Serve frontend stylesheets."""
        return send_from_directory(FRONTEND_DIR / "css", filename)

    @app.get("/js/<path:filename>")
    def serve_js(filename: str):
        """Serve frontend JavaScript modules."""
        return send_from_directory(FRONTEND_DIR / "js", filename)

    @app.get("/vendor/<path:filename>")
    def serve_vendor(filename: str):
        """Serve bundled offline-ready third-party libraries (e.g., Leaflet)."""
        return send_from_directory(FRONTEND_DIR / "vendor", filename)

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
