"""Shared Flask extensions (kept in a separate file to avoid circular imports)."""

from flask_sqlalchemy import SQLAlchemy

db = SQLAlchemy()
