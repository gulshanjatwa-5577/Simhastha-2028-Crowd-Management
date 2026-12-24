"""Blueprint registration for all Simhastha 2028 REST API routes."""

from flask import Flask

from backend.routes.auth import auth_bp
from backend.routes.lost_found import lost_found_bp
from backend.routes.parking import parking_bp
from backend.routes.river_alerts import river_alerts_bp
from backend.routes.sanitation import sanitation_bp
from backend.routes.volunteers import volunteers_bp
from backend.routes.zones import zones_bp


def register_blueprints(app: Flask) -> None:
    """Attach all modular API blueprints to the Flask application."""
    app.register_blueprint(auth_bp)
    app.register_blueprint(zones_bp)
    app.register_blueprint(sanitation_bp)
    app.register_blueprint(lost_found_bp)
    app.register_blueprint(volunteers_bp)
    app.register_blueprint(parking_bp)
    app.register_blueprint(river_alerts_bp)
