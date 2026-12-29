"""Authentication API: register, login, logout, me."""

import re

from flask import Blueprint, jsonify, request, session

from extensions import db
from models.user import User
from routes.helpers import current_user, login_required

auth_bp = Blueprint("auth_api", __name__, url_prefix="/api")

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[A-Za-z]{2,}$")


@auth_bp.route("/register", methods=["POST"])
def register():
    data = request.get_json(silent=True) or {}
    username = str(data.get("username", "")).strip()
    email = str(data.get("email", "")).strip().lower()
    password = str(data.get("password", ""))

    errors = {}
    if len(username) < 3:
        errors["username"] = "Username must be at least 3 characters long."
    if not EMAIL_RE.match(email):
        errors["email"] = "Please enter a valid email address."
    if len(password) < 6:
        errors["password"] = "Password must be at least 6 characters long."
    if errors:
        return jsonify({"error": "Please fix the highlighted fields.", "errors": errors}), 400

    if User.query.filter_by(email=email).first():
        return jsonify({"error": "An account with this email already exists."}), 409

    user = User(username=username, email=email)
    user.set_password(password)
    db.session.add(user)
    db.session.commit()

    session.clear()
    session["user_id"] = user.id
    session["username"] = user.username
    session.permanent = True
    return jsonify({"message": "Account created successfully.", "user": user.to_dict()}), 201


@auth_bp.route("/login", methods=["POST"])
def login():
    data = request.get_json(silent=True) or {}
    email = str(data.get("email", "")).strip().lower()
    password = str(data.get("password", ""))

    if not email or not password:
        return jsonify({"error": "Email and password are required."}), 400

    user = User.query.filter_by(email=email).first()
    if user is None or not user.check_password(password):
        return jsonify({"error": "Invalid email or password."}), 401

    session.clear()
    session["user_id"] = user.id
    session["username"] = user.username
    session.permanent = True
    return jsonify({"message": "Logged in successfully.", "user": user.to_dict()}), 200


@auth_bp.route("/logout", methods=["POST"])
def logout():
    session.clear()
    return jsonify({"message": "Logged out successfully."}), 200


@auth_bp.route("/session", methods=["GET"])
def session_info():
    """Public: tells the frontend who is logged in (200 with user = null when nobody is)."""
    user_id = session.get("user_id")
    user = db.session.get(User, user_id) if user_id else None
    return jsonify({"user": user.to_dict() if user else None}), 200


@auth_bp.route("/me", methods=["GET"])
@login_required
def me():
    return jsonify({"user": current_user().to_dict()}), 200
