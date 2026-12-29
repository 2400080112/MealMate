"""Favorites API: list, add, remove."""

from flask import Blueprint, jsonify

from extensions import db
from models.favorite import Favorite
from models.recipe import Recipe
from routes.helpers import current_user, login_required

favorites_bp = Blueprint("favorites_api", __name__, url_prefix="/api/favorites")


@favorites_bp.route("", methods=["GET"])
@login_required
def list_favorites():
    user = current_user()
    favorites = (
        Favorite.query.filter_by(user_id=user.id)
        .order_by(Favorite.created_at.desc())
        .all()
    )
    return jsonify(
        {
            "favorites": [f.recipe.to_dict(is_favorite=True) for f in favorites if f.recipe],
            "total": len(favorites),
        }
    ), 200


@favorites_bp.route("/<int:recipe_id>", methods=["POST"])
@login_required
def add_favorite(recipe_id):
    user = current_user()
    recipe = db.session.get(Recipe, recipe_id)
    if recipe is None:
        return jsonify({"error": "Recipe not found."}), 404

    existing = Favorite.query.filter_by(user_id=user.id, recipe_id=recipe_id).first()
    if existing:
        return jsonify({"error": "This recipe is already in your favorites."}), 409

    favorite = Favorite(user_id=user.id, recipe_id=recipe_id)
    db.session.add(favorite)
    db.session.commit()
    return jsonify({"message": f"'{recipe.title}' added to favorites.", "favorite": favorite.to_dict()}), 201


@favorites_bp.route("/<int:recipe_id>", methods=["DELETE"])
@login_required
def remove_favorite(recipe_id):
    user = current_user()
    favorite = Favorite.query.filter_by(user_id=user.id, recipe_id=recipe_id).first()
    if favorite is None:
        return jsonify({"error": "This recipe is not in your favorites."}), 404

    db.session.delete(favorite)
    db.session.commit()
    return jsonify({"message": "Recipe removed from favorites."}), 200
