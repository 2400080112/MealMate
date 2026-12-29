"""MealMate - Flask REST API.

The frontend is a separate Vite + React app in the `frontend/` folder.

Run the API:      python app.py            (http://127.0.0.1:5000)
Run the frontend: cd frontend && npm run dev   (http://localhost:5173)
Production:       cd frontend && npm run build, then `python app.py` serves it at /
"""

import os

from flask import Flask, jsonify, request, send_from_directory
from sqlalchemy.exc import OperationalError

from config import BASE_DIR, Config
from extensions import db

FRONTEND_DIST = os.path.join(BASE_DIR, "frontend", "dist")


def _database_help(error) -> str:
    return (
        "\n\nMealMate could not connect to the database.\n"
        "  1. Is the MySQL service running?  (Windows: Services -> MySQL80 -> Start)\n"
        "  2. Did you create the database?   (mysql -u root -p  then:  CREATE DATABASE mealmate "
        "CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;)\n"
        "  3. Are DB_USER / DB_PASSWORD / DB_NAME correct in your .env file?\n"
        f"\nOriginal error: {error}\n"
    )


def create_app(config_class=Config) -> Flask:
    app = Flask(__name__, static_folder="static", static_url_path="/static")
    app.config.from_object(config_class)

    db.init_app(app)

    # ------------------------------------------------------------------
    # REST API blueprints
    # ------------------------------------------------------------------
    from routes.auth import auth_bp
    from routes.dashboard import dashboard_bp
    from routes.favorites import favorites_bp
    from routes.planner import planner_bp
    from routes.recipes import recipes_bp
    from routes.shopping import shopping_bp
    from routes.smart import smart_bp

    app.register_blueprint(auth_bp)
    app.register_blueprint(recipes_bp)
    app.register_blueprint(favorites_bp)
    app.register_blueprint(planner_bp)
    app.register_blueprint(shopping_bp)
    app.register_blueprint(dashboard_bp)
    app.register_blueprint(smart_bp)

    # ------------------------------------------------------------------
    # Database tables + sample recipes
    # ------------------------------------------------------------------
    from seed_data import seed_recipes

    with app.app_context():
        import models  # noqa: F401  (imports every model so create_all sees it)
        try:
            db.create_all()
        except OperationalError as exc:
            raise RuntimeError(_database_help(exc)) from exc
        seed_recipes()

    # ------------------------------------------------------------------
    # Health check
    # ------------------------------------------------------------------
    @app.route("/api/health", methods=["GET"])
    def health():
        return jsonify(
            {
                "status": "ok",
                "database": db.engine.url.render_as_string(hide_password=True),
            }
        ), 200

    # ------------------------------------------------------------------
    # Serve the built React app (after `npm run build`)
    # ------------------------------------------------------------------
    @app.route("/", defaults={"path": ""})
    @app.route("/<path:path>")
    def serve_react(path):
        if path.startswith("api/"):
            return jsonify({"error": "Resource not found."}), 404

        if path:
            candidate = os.path.join(FRONTEND_DIST, path)
            if os.path.isfile(candidate):
                return send_from_directory(FRONTEND_DIST, path)

        index_file = os.path.join(FRONTEND_DIST, "index.html")
        if os.path.isfile(index_file):
            return send_from_directory(FRONTEND_DIST, "index.html")

        return jsonify(
            {
                "message": "MealMate API is running.",
                "frontend": "not built yet - run: cd frontend && npm install && npm run dev",
                "health": "/api/health",
            }
        ), 200

    # ------------------------------------------------------------------
    # Error handlers (always JSON - this is an API)
    # ------------------------------------------------------------------
    @app.errorhandler(404)
    def not_found(_error):
        return jsonify({"error": "Resource not found."}), 404

    @app.errorhandler(405)
    def method_not_allowed(_error):
        return jsonify({"error": "Method not allowed for this endpoint."}), 405

    @app.errorhandler(500)
    def server_error(_error):
        db.session.rollback()
        return jsonify({"error": "Something went wrong on the server."}), 500

    return app


app = create_app()

if __name__ == "__main__":
    app.run(debug=True)
