"""MealMate - Recipe Discovery and Meal Planning App.

Run with:  python app.py
Then open: http://127.0.0.1:5000
"""

import os

from flask import Flask, jsonify, redirect, render_template, request, session, url_for

from config import INSTANCE_DIR, Config
from extensions import db


def create_app(config_class=Config) -> Flask:
    app = Flask(__name__)
    app.config.from_object(config_class)
    os.makedirs(INSTANCE_DIR, exist_ok=True)

    db.init_app(app)

    # ------------------------------------------------------------------
    # Blueprints (REST API)
    # ------------------------------------------------------------------
    from routes.auth import auth_bp
    from routes.dashboard import dashboard_bp
    from routes.favorites import favorites_bp
    from routes.planner import planner_bp
    from routes.recipes import recipes_bp
    from routes.shopping import shopping_bp

    app.register_blueprint(auth_bp)
    app.register_blueprint(recipes_bp)
    app.register_blueprint(favorites_bp)
    app.register_blueprint(planner_bp)
    app.register_blueprint(shopping_bp)
    app.register_blueprint(dashboard_bp)

    # ------------------------------------------------------------------
    # Database tables + sample recipes
    # ------------------------------------------------------------------
    from seed_data import seed_recipes

    with app.app_context():
        import models  # noqa: F401  (imports every model so create_all sees it)
        db.create_all()
        seed_recipes()

    # ------------------------------------------------------------------
    # Page routes (serve the HTML templates)
    # ------------------------------------------------------------------
    def logged_in() -> bool:
        return bool(session.get("user_id"))

    @app.route("/")
    def home():
        return render_template("index.html", active="home")

    @app.route("/login")
    def login_page():
        if logged_in():
            return redirect(url_for("dashboard_page"))
        return render_template("login.html", active="login")

    @app.route("/register")
    def register_page():
        if logged_in():
            return redirect(url_for("dashboard_page"))
        return render_template("register.html", active="register")

    @app.route("/dashboard")
    def dashboard_page():
        if not logged_in():
            return redirect(url_for("login_page"))
        return render_template("dashboard.html", active="dashboard")

    @app.route("/recipes")
    def recipes_page():
        return render_template("recipes.html", active="recipes")

    @app.route("/recipes/<int:recipe_id>")
    def recipe_details_page(recipe_id):
        return render_template("recipe_details.html", active="recipes", recipe_id=recipe_id)

    @app.route("/favorites")
    def favorites_page():
        if not logged_in():
            return redirect(url_for("login_page"))
        return render_template("favorites.html", active="favorites")

    @app.route("/meal-planner")
    def meal_planner_page():
        if not logged_in():
            return redirect(url_for("login_page"))
        return render_template("meal_planner.html", active="planner")

    @app.route("/shopping-list")
    def shopping_list_page():
        if not logged_in():
            return redirect(url_for("login_page"))
        return render_template("shopping_list.html", active="shopping")

    # ------------------------------------------------------------------
    # Error handlers
    # ------------------------------------------------------------------
    @app.errorhandler(404)
    def not_found(_error):
        if request.path.startswith("/api/"):
            return jsonify({"error": "Resource not found."}), 404
        return redirect(url_for("home"))

    @app.errorhandler(405)
    def method_not_allowed(_error):
        if request.path.startswith("/api/"):
            return jsonify({"error": "Method not allowed for this endpoint."}), 405
        return redirect(url_for("home"))

    @app.errorhandler(500)
    def server_error(_error):
        db.session.rollback()
        if request.path.startswith("/api/"):
            return jsonify({"error": "Something went wrong on the server."}), 500
        return render_template("index.html", active="home"), 500

    return app


app = create_app()

if __name__ == "__main__":
    app.run(debug=True)
