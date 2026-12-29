"""Weekly meal planner API."""

from datetime import date, datetime, timedelta

from flask import Blueprint, jsonify, request

from extensions import db
from models.meal_plan import MEAL_TYPES, MealPlan
from models.recipe import Recipe
from routes.helpers import current_user, login_required

planner_bp = Blueprint("planner_api", __name__, url_prefix="/api/meal-plans")

DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]


def _parse_date(value):
    """Return a date for 'YYYY-MM-DD', or None when invalid."""
    if not value:
        return None
    try:
        return datetime.strptime(str(value), "%Y-%m-%d").date()
    except (ValueError, TypeError):
        return None


def _week_start(value=None):
    """Monday of the week containing `value` (default: today)."""
    day = _parse_date(value) or date.today()
    return day - timedelta(days=day.weekday())


@planner_bp.route("", methods=["GET"])
@login_required
def list_meal_plans():
    user = current_user()
    query = MealPlan.query.filter_by(user_id=user.id)

    start = _parse_date(request.args.get("start"))
    end = _parse_date(request.args.get("end"))
    if start:
        query = query.filter(MealPlan.meal_date >= start)
    if end:
        query = query.filter(MealPlan.meal_date <= end)

    plans = query.order_by(MealPlan.meal_date.asc(), MealPlan.meal_type.asc()).all()
    return jsonify({"meal_plans": [p.to_dict() for p in plans], "total": len(plans)}), 200


@planner_bp.route("/week", methods=["GET"])
@login_required
def week_plan():
    """The 7-day grid (Mon-Sun) for the planner page."""
    user = current_user()
    start = _week_start(request.args.get("start"))
    end = start + timedelta(days=6)

    plans = (
        MealPlan.query.filter(
            MealPlan.user_id == user.id,
            MealPlan.meal_date >= start,
            MealPlan.meal_date <= end,
        )
        .all()
    )
    by_slot = {(p.meal_date, p.meal_type): p for p in plans}

    today = date.today()
    days = []
    for offset in range(7):
        day = start + timedelta(days=offset)
        days.append(
            {
                "date": day.isoformat(),
                "day_name": DAY_NAMES[offset],
                "short_date": day.strftime("%d %b"),
                "is_today": day == today,
                "meals": {
                    meal_type: (by_slot[(day, meal_type)].to_dict() if (day, meal_type) in by_slot else None)
                    for meal_type in MEAL_TYPES
                },
            }
        )

    return jsonify(
        {
            "start": start.isoformat(),
            "end": end.isoformat(),
            "days": days,
            "meal_types": list(MEAL_TYPES),
        }
    ), 200


@planner_bp.route("", methods=["POST"])
@login_required
def create_meal_plan():
    user = current_user()
    data = request.get_json(silent=True) or {}

    recipe_id = data.get("recipe_id")
    meal_date = _parse_date(data.get("meal_date"))
    meal_type = str(data.get("meal_type", "")).strip()

    if not recipe_id:
        return jsonify({"error": "recipe_id is required."}), 400
    if meal_date is None:
        return jsonify({"error": "meal_date must be a valid date in YYYY-MM-DD format."}), 400
    if meal_type not in MEAL_TYPES:
        return jsonify({"error": f"meal_type must be one of: {', '.join(MEAL_TYPES)}."}), 400

    recipe = db.session.get(Recipe, recipe_id)
    if recipe is None:
        return jsonify({"error": "Recipe not found."}), 404

    clash = MealPlan.query.filter_by(
        user_id=user.id, meal_date=meal_date, meal_type=meal_type
    ).first()
    if clash:
        return jsonify(
            {
                "error": f"{meal_type} on {meal_date.isoformat()} already has a meal. Edit or remove it first.",
                "existing": clash.to_dict(),
            }
        ), 409

    plan = MealPlan(user_id=user.id, recipe_id=recipe.id, meal_date=meal_date, meal_type=meal_type)
    db.session.add(plan)
    db.session.commit()
    return jsonify({"message": f"'{recipe.title}' added to {meal_type}.", "meal_plan": plan.to_dict()}), 201


@planner_bp.route("/<int:plan_id>", methods=["PUT"])
@login_required
def update_meal_plan(plan_id):
    user = current_user()
    plan = MealPlan.query.filter_by(id=plan_id, user_id=user.id).first()
    if plan is None:
        return jsonify({"error": "Meal plan entry not found."}), 404

    data = request.get_json(silent=True) or {}
    new_recipe_id = data.get("recipe_id", plan.recipe_id)
    new_date = _parse_date(data.get("meal_date")) if data.get("meal_date") else plan.meal_date
    new_type = str(data.get("meal_type", plan.meal_type)).strip()

    if new_date is None:
        return jsonify({"error": "meal_date must be a valid date in YYYY-MM-DD format."}), 400
    if new_type not in MEAL_TYPES:
        return jsonify({"error": f"meal_type must be one of: {', '.join(MEAL_TYPES)}."}), 400

    recipe = db.session.get(Recipe, new_recipe_id)
    if recipe is None:
        return jsonify({"error": "Recipe not found."}), 404

    clash = MealPlan.query.filter(
        MealPlan.user_id == user.id,
        MealPlan.meal_date == new_date,
        MealPlan.meal_type == new_type,
        MealPlan.id != plan.id,
    ).first()
    if clash:
        return jsonify({"error": "That slot already has a different meal."}), 409

    plan.recipe_id = recipe.id
    plan.meal_date = new_date
    plan.meal_type = new_type
    db.session.commit()
    return jsonify({"message": "Meal plan updated.", "meal_plan": plan.to_dict()}), 200


@planner_bp.route("/<int:plan_id>", methods=["DELETE"])
@login_required
def delete_meal_plan(plan_id):
    user = current_user()
    plan = MealPlan.query.filter_by(id=plan_id, user_id=user.id).first()
    if plan is None:
        return jsonify({"error": "Meal plan entry not found."}), 404

    db.session.delete(plan)
    db.session.commit()
    return jsonify({"message": "Meal removed from your plan."}), 200
