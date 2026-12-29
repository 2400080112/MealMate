"""Shared helpers used by the API blueprints."""

from functools import wraps

from flask import g, jsonify, request, session

from extensions import db
from models.user import User


def login_required(view):
    """Block the request with HTTP 401 unless a valid session exists."""

    @wraps(view)
    def wrapped(*args, **kwargs):
        user_id = session.get("user_id")
        user = db.session.get(User, user_id) if user_id else None
        if user is None:
            session.clear()
            return jsonify({"error": "Authentication required. Please log in."}), 401
        g.current_user = user
        return view(*args, **kwargs)

    return wrapped


def current_user():
    """The logged-in User for this request (only inside login_required views)."""
    return g.get("current_user")


def json_body() -> dict:
    """Read a JSON body safely, returning {} when it is missing or malformed."""
    data = request.get_json(silent=True)
    return data if isinstance(data, dict) else {}
