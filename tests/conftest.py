"""Pytest fixtures for isolated backend API testing.

IMPORTANT:
    Dummy environment variables and a temporary SQLite database path are set
    BEFORE importing ``backend.app`` so ``backend/simhastha_2028.db`` and the
    local ``.env`` file are never touched, modified, or read into test logs.
"""

import atexit
import os
from pathlib import Path
import shutil
import tempfile

# Create an isolated temporary directory solely for the initial module import.
_BOOTSTRAP_TMP_DIR = tempfile.mkdtemp(prefix="simhastha_pytest_bootstrap_")
atexit.register(shutil.rmtree, _BOOTSTRAP_TMP_DIR, ignore_errors=True)

TEST_SECRET_KEY = "pytest-dummy-secret-key-not-for-production"
TEST_CCTV_API_KEY = "pytest-dummy-cctv-api-key"
TEST_ADMIN_PASSWORD = "pytest-dummy-admin-password"

# os.environ takes precedence over python-dotenv's default load_dotenv().
os.environ["SECRET_KEY"] = TEST_SECRET_KEY
os.environ["CCTV_API_KEY"] = TEST_CCTV_API_KEY
os.environ["ADMIN_DEFAULT_PASSWORD"] = TEST_ADMIN_PASSWORD
os.environ["DATABASE_URL"] = (
    f"sqlite:///{(Path(_BOOTSTRAP_TMP_DIR) / 'bootstrap.db').as_posix()}"
)
os.environ["FLASK_DEBUG"] = "false"

import pytest  # noqa: E402

from backend.app import create_app  # noqa: E402
from backend.config import Config  # noqa: E402
from backend.models import db  # noqa: E402
from backend.seed import seed_database  # noqa: E402


@pytest.fixture()
def app(tmp_path):
    """Create a fresh Flask app backed by a per-test temp SQLite database."""
    test_db_path = tmp_path / "test_simhastha.db"

    class TestConfig(Config):
        TESTING = True
        DEBUG = False
        SECRET_KEY = TEST_SECRET_KEY
        CCTV_API_KEY = TEST_CCTV_API_KEY
        ADMIN_DEFAULT_PASSWORD = TEST_ADMIN_PASSWORD
        SQLALCHEMY_DATABASE_URI = f"sqlite:///{test_db_path.as_posix()}"

    flask_app = create_app(TestConfig)
    with flask_app.app_context():
        db.drop_all()
        db.create_all()
        seed_database(admin_default_password=TEST_ADMIN_PASSWORD)
        yield flask_app
        db.session.remove()
        db.engine.dispose()


@pytest.fixture()
def client(app):
    """Return a Flask test client bound to the isolated test app."""
    return app.test_client()


@pytest.fixture()
def api_key_headers():
    """HTTP headers carrying the dummy test CCTV X-API-Key."""
    return {"X-API-Key": TEST_CCTV_API_KEY}


@pytest.fixture()
def admin_token(client):
    """Log in as the seeded demo Admin and return a signed Bearer token."""
    resp = client.post(
        "/api/auth/login",
        json={"username": "admin", "password": TEST_ADMIN_PASSWORD},
    )
    assert resp.status_code == 200
    return resp.get_json()["token"]


@pytest.fixture()
def admin_headers(admin_token):
    """HTTP headers carrying the Admin Bearer token."""
    return {"Authorization": f"Bearer {admin_token}"}
