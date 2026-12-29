"""Shopping list API: generate from meal plans, mark purchased, remove."""

from datetime import datetime

from flask import Blueprint, jsonify, request

from extensions import db
from models.meal_plan import MealPlan
from models.recipe import Recipe
from models.shopping_list import ShoppingList
from routes.helpers import current_user, login_required

shopping_bp = Blueprint("shopping_api", __name__, url_prefix="/api/shopping-list")


def _parse_date(value):
    if not value:
        return None
    try:
        return datetime.strptime(str(value), "%Y-%m-%d").date()
    except (ValueError, TypeError):
        return None


def _format_amount(value: float) -> str:
    if abs(value - round(value)) < 1e-9:
        return str(int(round(value)))
    return f"{value:.2f}".rstrip("0").rstrip(".")


def _merge_ingredients(user_id, start=None, end=None) -> dict:
    """Combine the ingredients of every planned recipe, adding up same name + unit."""
    query = MealPlan.query.filter_by(user_id=user_id)
    if start:
        query = query.filter(MealPlan.meal_date >= start)
    if end:
        query = query.filter(MealPlan.meal_date <= end)

    merged = {}
    for plan in query.all():
        recipe = plan.recipe
        if recipe is None:
            continue
        for ingredient in recipe.ingredients_list():
            name = str(ingredient.get("name", "")).strip()
            if not name:
                continue
            unit = str(ingredient.get("unit", "") or "").strip()
            try:
                amount = float(ingredient.get("amount") or 0)
            except (TypeError, ValueError):
                amount = 0.0
            key = (name.lower(), unit.lower())
            entry = merged.setdefault(key, {"name": name, "unit": unit, "amount": 0.0})
            entry["amount"] += amount
    return merged


def _item_payload(items):
    return {
        "items": [i.to_dict() for i in items],
        "total": len(items),
        "purchased": sum(1 for i in items if i.is_purchased),
        "remaining": sum(1 for i in items if not i.is_purchased),
    }


@shopping_bp.route("", methods=["GET"])
@login_required
def get_shopping_list():
    user = current_user()
    items = (
        ShoppingList.query.filter_by(user_id=user.id)
        .order_by(ShoppingList.is_purchased.asc(), ShoppingList.ingredient_name.asc())
        .all()
    )
    return jsonify(_item_payload(items)), 200


@shopping_bp.route("", methods=["POST"])
@login_required
def create_shopping_list():
    """Two uses:
    - {} or {"start_date": .., "end_date": ..}  -> generate/refresh from meal plans
    - {"ingredient_name": "..", "quantity": ".."} -> add one manual item
    """
    user = current_user()
    data = request.get_json(silent=True) or {}

    # --- manual single item ------------------------------------------------
    if data.get("ingredient_name"):
        name = str(data.get("ingredient_name")).strip()
        quantity = str(data.get("quantity", "") or "").strip()
        if not name:
            return jsonify({"error": "ingredient_name cannot be empty."}), 400
        if len(name) > 120:
            return jsonify({"error": "ingredient_name is too long."}), 400

        item = ShoppingList(user_id=user.id, ingredient_name=name, quantity=quantity)
        db.session.add(item)
        db.session.commit()
        return jsonify({"message": f"'{name}' added to your shopping list.", "item": item.to_dict()}), 201

    # --- generate from meal plans -----------------------------------------
    start = _parse_date(data.get("start_date"))
    end = _parse_date(data.get("end_date"))
    merged = _merge_ingredients(user.id, start, end)

    if not merged:
        return jsonify(
            {"error": "No meals planned yet. Add meals in the Meal Planner first."}
        ), 400

    existing = {
        row.ingredient_name.lower(): row
        for row in ShoppingList.query.filter_by(user_id=user.id).all()
    }
    seen = set()
    for entry in merged.values():
        quantity = _format_amount(entry["amount"])
        if entry["unit"]:
            quantity = f"{quantity} {entry['unit']}"
        key = entry["name"].lower()
        row = existing.get(key)
        if row is None:
            db.session.add(
                ShoppingList(user_id=user.id, ingredient_name=entry["name"], quantity=quantity)
            )
        else:
            row.ingredient_name = entry["name"]
            row.quantity = quantity  # is_purchased is kept as the user left it
        seen.add(key)

    for key, row in existing.items():
        if key not in seen:
            db.session.delete(row)

    db.session.commit()

    items = (
        ShoppingList.query.filter_by(user_id=user.id)
        .order_by(ShoppingList.is_purchased.asc(), ShoppingList.ingredient_name.asc())
        .all()
    )
    payload = _item_payload(items)
    payload["message"] = f"Shopping list generated with {len(merged)} combined ingredients."
    return jsonify(payload), 200


@shopping_bp.route("/<int:item_id>", methods=["PUT"])
@login_required
def update_shopping_item(item_id):
    user = current_user()
    item = ShoppingList.query.filter_by(id=item_id, user_id=user.id).first()
    if item is None:
        return jsonify({"error": "Shopping list item not found."}), 404

    data = request.get_json(silent=True) or {}
    if "is_purchased" in data:
        item.is_purchased = bool(data.get("is_purchased"))
    if "quantity" in data:
        item.quantity = str(data.get("quantity") or "").strip()
    if "ingredient_name" in data:
        name = str(data.get("ingredient_name") or "").strip()
        if not name:
            return jsonify({"error": "ingredient_name cannot be empty."}), 400
        item.ingredient_name = name

    db.session.commit()
    return jsonify({"message": "Shopping list item updated.", "item": item.to_dict()}), 200


@shopping_bp.route("/<int:item_id>", methods=["DELETE"])
@login_required
def delete_shopping_item(item_id):
    user = current_user()
    item = ShoppingList.query.filter_by(id=item_id, user_id=user.id).first()
    if item is None:
        return jsonify({"error": "Shopping list item not found."}), 404

    db.session.delete(item)
    db.session.commit()
    return jsonify({"message": "Item removed from your shopping list."}), 200


@shopping_bp.route("", methods=["DELETE"])
@login_required
def clear_shopping_list():
    """Clear the whole shopping list of the logged-in user."""
    user = current_user()
    deleted = ShoppingList.query.filter_by(user_id=user.id).delete()
    db.session.commit()
    return jsonify(
        {"message": f"Cleared {deleted} item(s) from your shopping list.", "deleted": deleted}
    ), 200


@shopping_bp.route("/recipe/<int:recipe_id>", methods=["POST"])
@login_required
def add_recipe_ingredients(recipe_id):
    """Add the ingredients of one recipe to the shopping list.

    Body (optional): {"only": ["Salt", "Oil"]} -> add just those ingredients
    (used by the "cook from what you have" page to add only what is missing).
    Ingredients that are already on the list are skipped.
    """
    user = current_user()
    recipe = db.session.get(Recipe, recipe_id)
    if recipe is None:
        return jsonify({"error": "Recipe not found."}), 404

    data = request.get_json(silent=True) or {}
    only = data.get("only")
    only_set = {str(n).strip().lower() for n in only} if isinstance(only, list) and only else None

    existing = {
        item.ingredient_name.lower()
        for item in ShoppingList.query.filter_by(user_id=user.id).all()
    }

    added = 0
    for ingredient in recipe.ingredients_list():
        name = str(ingredient.get("name") or "").strip()
        if not name or name.lower() in existing:
            continue
        if only_set is not None and name.lower() not in only_set:
            continue

        quantity = _format_amount(float(ingredient.get("amount") or 0))
        unit = str(ingredient.get("unit") or "").strip()
        if unit:
            quantity = f"{quantity} {unit}"

        db.session.add(ShoppingList(user_id=user.id, ingredient_name=name, quantity=quantity))
        existing.add(name.lower())
        added += 1

    db.session.commit()
    return jsonify(
        {
            "message": f"Added {added} ingredient(s) from '{recipe.title}' to your shopping list.",
            "added": added,
        }
    ), 200
