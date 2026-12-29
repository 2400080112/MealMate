"""Recipe discovery API: list, filter, search and view details."""

from flask import Blueprint, jsonify, request, session

from extensions import db
from models.favorite import Favorite
from models.recipe import Recipe

recipes_bp = Blueprint("recipes_api", __name__, url_prefix="/api/recipes")

# Cuisines that belong to the "Indian" group (everything else is "International").
INDIAN_CUISINES = ("South Indian", "North Indian")
DIFFICULTIES = ("Easy", "Medium", "Hard")


def _favorite_ids(user_id):
    if not user_id:
        return set()
    rows = db.session.query(Favorite.recipe_id).filter(Favorite.user_id == user_id).all()
    return {row[0] for row in rows}


def _filtered_query():
    """Build the recipe query from the request's query string."""
    args = request.args
    q = (args.get("q") or "").strip()
    diet = (args.get("diet") or "").strip()
    category = (args.get("category") or "").strip()
    cuisine = (args.get("cuisine") or "").strip()
    cuisine_group = (args.get("cuisine_group") or "").strip().lower()
    difficulty = (args.get("difficulty") or "").strip()
    max_time = args.get("max_time", type=int)
    sort = (args.get("sort") or "rating").strip()

    query = Recipe.query

    if q:
        like = f"%{q}%"
        query = query.filter(
            db.or_(
                Recipe.title.ilike(like),
                Recipe.description.ilike(like),
                Recipe.cuisine.ilike(like),
                Recipe.ingredients.ilike(like),
            )
        )
    if diet:
        query = query.filter(Recipe.diet == diet)
    if category:
        query = query.filter(Recipe.category == category)
    if cuisine:
        query = query.filter(Recipe.cuisine == cuisine)
    if cuisine_group == "indian":
        query = query.filter(Recipe.cuisine.in_(INDIAN_CUISINES))
    elif cuisine_group == "international":
        query = query.filter(Recipe.cuisine.notin_(INDIAN_CUISINES))
    if difficulty:
        query = query.filter(Recipe.difficulty == difficulty)
    if max_time and max_time > 0:
        query = query.filter((Recipe.preparation_time + Recipe.cooking_time) <= max_time)

    if sort == "time":
        query = query.order_by((Recipe.preparation_time + Recipe.cooking_time).asc())
    elif sort == "title":
        query = query.order_by(Recipe.title.asc())
    elif sort == "newest":
        query = query.order_by(Recipe.id.desc())
    else:
        query = query.order_by(Recipe.rating.desc(), Recipe.title.asc())

    return query


def _paginated_response(query):
    page = max(request.args.get("page", 1, type=int) or 1, 1)
    per_page = request.args.get("per_page", 12, type=int) or 12
    per_page = max(1, min(per_page, 50))

    total = query.count()
    recipes = query.offset((page - 1) * per_page).limit(per_page).all()
    fav_ids = _favorite_ids(session.get("user_id"))

    pages = (total + per_page - 1) // per_page if total else 0
    return jsonify(
        {
            "recipes": [r.to_dict(is_favorite=(r.id in fav_ids)) for r in recipes],
            "total": total,
            "page": page,
            "per_page": per_page,
            "pages": pages,
        }
    ), 200


@recipes_bp.route("", methods=["GET"])
def list_recipes():
    return _paginated_response(_filtered_query())


@recipes_bp.route("/search", methods=["GET"])
def search_recipes():
    q = (request.args.get("q") or "").strip()
    if not q:
        return jsonify({"error": "Please provide a search term (q)."}), 400
    return _paginated_response(_filtered_query())


@recipes_bp.route("/meta", methods=["GET"])
def recipe_meta():
    """Filter options for the discovery page dropdowns."""
    cuisines = [r[0] for r in db.session.query(Recipe.cuisine).distinct().order_by(Recipe.cuisine).all()]
    categories = [r[0] for r in db.session.query(Recipe.category).distinct().all()]
    order = ["Breakfast", "Lunch", "Dinner", "Snacks"]
    categories = sorted(categories, key=lambda c: order.index(c) if c in order else 99)
    return jsonify(
        {
            "cuisines": cuisines,
            "cuisine_groups": {
                "Indian": [c for c in cuisines if c in INDIAN_CUISINES],
                "International": [c for c in cuisines if c not in INDIAN_CUISINES],
            },
            "categories": categories,
            "diets": ["Vegetarian", "Non-Vegetarian"],
            "difficulties": list(DIFFICULTIES),
            "total": Recipe.query.count(),
        }
    ), 200


@recipes_bp.route("/<int:recipe_id>", methods=["GET"])
def get_recipe(recipe_id):
    recipe = db.session.get(Recipe, recipe_id)
    if recipe is None:
        return jsonify({"error": "Recipe not found."}), 404

    user_id = session.get("user_id")
    is_fav = False
    if user_id:
        is_fav = (
            Favorite.query.filter_by(user_id=user_id, recipe_id=recipe.id).first() is not None
        )
    return jsonify({"recipe": recipe.to_dict(full=True, is_favorite=is_fav)}), 200
