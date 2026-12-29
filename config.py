"""Application configuration for MealMate.

Database: MySQL by default (PyMySQL driver).

The easiest way to change the connection is a `.env` file next to this file:

    DB_USER=root
    DB_PASSWORD=yourpassword
    DB_HOST=localhost
    DB_PORT=3306
    DB_NAME=mealmate

(see `.env.example`). You can also set DATABASE_URL to any SQLAlchemy URL,
for example a PostgreSQL one.
"""

import os
from urllib.parse import quote_plus

from dotenv import load_dotenv

BASE_DIR = os.path.abspath(os.path.dirname(__file__))

# Load variables from .env (if the file exists) into os.environ
load_dotenv(os.path.join(BASE_DIR, ".env"))

DB_USER = os.environ.get("DB_USER", "root")
DB_PASSWORD = os.environ.get("DB_PASSWORD", "")
DB_HOST = os.environ.get("DB_HOST", "localhost")
DB_PORT = os.environ.get("DB_PORT", "3306")
DB_NAME = os.environ.get("DB_NAME", "mealmate")

_auth = f"{DB_USER}:{quote_plus(DB_PASSWORD)}" if DB_PASSWORD else DB_USER
MYSQL_URI = f"mysql+pymysql://{_auth}@{DB_HOST}:{DB_PORT}/{DB_NAME}?charset=utf8mb4"


class Config:
    """Default (development) configuration."""

    SECRET_KEY = os.environ.get("SECRET_KEY", "mealmate-dev-secret-key-change-in-production")

    # DATABASE_URL wins when it is set (used by the tests, or for PostgreSQL).
    SQLALCHEMY_DATABASE_URI = os.environ.get("DATABASE_URL", MYSQL_URI)
    SQLALCHEMY_TRACK_MODIFICATIONS = False

    # MySQL closes idle connections after a while - check before using one.
    SQLALCHEMY_ENGINE_OPTIONS = {"pool_pre_ping": True, "pool_recycle": 280}

    # Session cookie settings
    SESSION_COOKIE_HTTPONLY = True
    SESSION_COOKIE_SAMESITE = "Lax"
    PERMANENT_SESSION_LIFETIME = 60 * 60 * 24 * 7  # 7 days

    JSON_SORT_KEYS = False
