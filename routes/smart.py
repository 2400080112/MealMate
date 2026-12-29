"""MealMate "Smart Kitchen" API.

Four helpers that turn the plain recipe catalogue into something smarter:

  GET  /api/recipes/<id>/similar   - "You may also like" (shared ingredients + cuisine)
  POST /api/pantry/match           - "Cook from what you have" (ingredient match %)
  POST /api/smart-plan             - auto-fill a balanced 7-day meal plan
  GET  /api/nutrition/week         - calories / protein per day for the current week
"""

import re
from datetime import date, datetime, timedelta

from flask import Blueprint, jsonify, request

from extensions import db
from models.meal_plan import MEAL_TYPES, MealPlan
from models.recipe import Recipe
from routes.helpers import current_user, login_required

smart_bp = Blueprint("smart_api", __name__, url_prefix="/api")

DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
NUTRIENTS = ("calories", "protein", "carbs", "fat")


# ---------------------------------------------------------------------------
# small helpers
# ---------------------------------------------------------------------------
def _parse_date(value):
    if not value:
        return None
    try:
        return datetime.strptime(str(value), "%Y-%m-%d").date()
    except (ValueError, TypeError):
        return None


def _week_start(value=None):
    day = _parse_date(value) or date.today()
    return day - timedelta(days=day.weekday())


def _norm(text) -> str:
    return re.sub(r"\s+", " ", str(text or "").lower()).strip()


def _number(text) -> float:
    """'320 kcal' -> 320.0, '8 g' -> 8.0, 'n/a' -> 0.0"""
    match = re.search(r"-?\d+(\.\d+)?", str(text or ""))
    return float(match.group()) if match else 0.0


def recipe_nutrition(recipe) -> dict:
    """Nutrition of one recipe as numbers (per serving)."""
    raw = recipe.nutrition_dict()
    return {key: _number(raw.get(key)) for key in NUTRIENTS}


def _ingredient_names(recipe) -> set:
    return {_norm(item.get("name")) for item in recipe.ingredients_list() if item.get("name")}


# ---------------------------------------------------------------------------
# 1. "You may also like"
# ---------------------------------------------------------------------------
@smart_bp.route("/recipes/<int:recipe_id>/similar", methods=["GET"])
def similar_recipes(recipe_id):
    recipe = db.session.get(Recipe, recipe_id)
    if recipe is None:
        return jsonify({"error": "Recipe not found."}), 404

    base = _ingredient_names(recipe)
    scored = []

    for other in Recipe.query.filter(Recipe.id != recipe.id).all():
        other_set = _ingredient_names(other)
        shared = base & other_set
        if not shared and other.cuisine != recipe.cuisine:
            continue
        union = (base | other_set) or {""}
        score = len(shared) / len(union)                       # Jaccard similarity
        if other.cuisine == recipe.cuisine:
            score += 0.35
        if other.category == recipe.category:
            score += 0.10
        scored.append((score, len(shared), other))

    scored.sort(key=lambda row: (-row[0], -(row[2].rating or 0)))

    return jsonify(
        {
            "recipes": [
                {**other.to_dict(), "shared_ingredients": shared_count}
                for _score, shared_count, other in scored[:4]
            ]
        }
    ), 200


# ---------------------------------------------------------------------------
# 2. "Cook from what you have"
# ---------------------------------------------------------------------------
@smart_bp.route("/pantry/match", methods=["POST"])
def pantry_match():
    data = request.get_json(silent=True) or {}
    raw = data.get("ingredients") or []

    if isinstance(raw, str):
        raw = re.split(r"[,\n;]+", raw)

    pantry = [_norm(item) for item in raw if _norm(item)]
    pantry = list(dict.fromkeys(pantry))  # remove duplicates, keep order

    if not pantry:
        return jsonify({"error": "Please enter at least one ingredient you have."}), 400

    results = []
    for recipe in Recipe.query.all():
        ingredients = recipe.ingredients_list()
        if not ingredients:
            continue

        matched, missing = [], []
        for item in ingredients:
            name = _norm(item.get("name"))
            if any(p in name or name in p for p in pantry):
                matched.append(item.get("name"))
            else:
                missing.append(
                    {
                        "name": item.get("name"),
                        "amount": item.get("amount"),
                        "unit": item.get("unit"),
                    }
                )

        percent = round(len(matched) / len(ingredients) * 100)
        if percent == 0:
            continue

        entry = recipe.to_dict()
        entry.update({"match_percent": percent, "matched": matched, "missing": missing})
        results.append(entry)

    results.sort(key=lambda r: (-r["match_percent"], -(r["rating"] or 0)))

    return jsonify(
        {
            "pantry": pantry,
            "total": len(results),
            "recipes": results[:24],
        }
    ), 200


# ---------------------------------------------------------------------------
# 3. Auto meal plan
# ---------------------------------------------------------------------------
@smart_bp.route("/smart-plan", methods=["POST"])
@login_required
def smart_plan():
    """Fill the week automatically.

    Preferences (all optional):
      start_date  Monday of the week (default: this week)
      diet        "Vegetarian" / "Non-Vegetarian"
      max_time    total minutes (prep + cook) allowed per recipe
      replace     true = overwrite meals that are already planned
      meal_types  subset of Breakfast / Lunch / Dinner / Snacks
    """
    user = current_user()
    data = request.get_json(silent=True) or {}

    start = _parse_date(data.get("start_date")) or _week_start()
    diet = str(data.get("diet") or "").strip()
    replace = bool(data.get("replace"))
    meal_types = [m for m in (data.get("meal_types") or list(MEAL_TYPES)) if m in MEAL_TYPES]
    if not meal_types:
        return jsonify({"error": "meal_types must contain Breakfast, Lunch, Dinner or Snacks."}), 400

    try:
        max_time = int(data.get("max_time")) if data.get("max_time") else None
    except (TypeError, ValueError):
        max_time = None

    candidates = Recipe.query.all()
    if diet:
        candidates = [r for r in candidates if r.diet == diet]
    if max_time:
        candidates = [
            r for r in candidates
            if (r.preparation_time or 0) + (r.cooking_time or 0) <= max_time
        ]
    if not candidates:
        return jsonify({"error": "No recipes match those preferences. Try a wider time limit."}), 400

    end = start + timedelta(days=6)
    existing = {
        (plan.meal_date, plan.meal_type): plan
        for plan in MealPlan.query.filter(
            MealPlan.user_id == user.id,
            MealPlan.meal_date >= start,
            MealPlan.meal_date <= end,
        ).all()
    }

    use_count = {}       # how often a recipe is already used this week
    filled = 0
    kept = 0

    for offset in range(7):
        day = start + timedelta(days=offset)
        day_cuisines = set()

        for meal_type in meal_types:
            slot = (day, meal_type)

            if slot in existing and not replace:
                kept += 1
                plan = existing[slot]
                use_count[plan.recipe_id] = use_count.get(plan.recipe_id, 0) + 1
                if plan.recipe:
                    day_cuisines.add(plan.recipe.cuisine)
                continue

            best, best_score = None, None
            for recipe in candidates:
                score = recipe.rating or 0

                # prefer a recipe that belongs to this meal type
                if recipe.category == meal_type:
                    score += 3
                elif meal_type in ("Lunch", "Dinner") and recipe.category in ("Lunch", "Dinner"):
                    score += 1.5

                # variety: fewer repeats, fewer cuisines on the same day
                score -= 2.5 * use_count.get(recipe.id, 0)
                if recipe.cuisine in day_cuisines:
                    score -= 0.5

                if best_score is None or score > best_score:
                    best, best_score = recipe, score

            if best is None:
                continue

            if slot in existing:
                existing[slot].recipe_id = best.id
            else:
                db.session.add(
                    MealPlan(
                        user_id=user.id,
                        recipe_id=best.id,
                        meal_date=day,
                        meal_type=meal_type,
                    )
                )

            use_count[best.id] = use_count.get(best.id, 0) + 1
            day_cuisines.add(best.cuisine)
            filled += 1

    db.session.commit()

    return jsonify(
        {
            "message": f"Smart plan filled {filled} meal slot(s). {kept} existing meal(s) kept.",
            "filled": filled,
            "kept": kept,
            "start": start.isoformat(),
        }
    ), 200


# ---------------------------------------------------------------------------
# 4. Weekly nutrition summary
# ---------------------------------------------------------------------------
@smart_bp.route("/nutrition/week", methods=["GET"])
@login_required
def nutrition_week():
    user = current_user()
    start = _week_start(request.args.get("start"))
    end = start + timedelta(days=6)

    plans = MealPlan.query.filter(
        MealPlan.user_id == user.id,
        MealPlan.meal_date >= start,
        MealPlan.meal_date <= end,
    ).all()

    totals = {key: 0.0 for key in NUTRIENTS}
    days = []

    for offset in range(7):
        day = start + timedelta(days=offset)
        day_plans = [p for p in plans if p.meal_date == day]

        day_sum = {key: 0.0 for key in NUTRIENTS}
        for plan in day_plans:
            if plan.recipe is None:
                continue
            for key, value in recipe_nutrition(plan.recipe).items():
                day_sum[key] += value

        for key in NUTRIENTS:
            totals[key] += day_sum[key]

        days.append(
            {
                "date": day.isoformat(),
                "day_name": DAY_NAMES[offset],
                "short_date": day.strftime("%d %b"),
                "is_today": day == date.today(),
                "meals": len(day_plans),
                "calories": round(day_sum["calories"]),
                "protein": round(day_sum["protein"], 1),
                "carbs": round(day_sum["carbs"], 1),
                "fat": round(day_sum["fat"], 1),
            }
        )

    average = {key: round(totals[key] / 7, 1) for key in NUTRIENTS}

    return jsonify(
        {
            "start": start.isoformat(),
            "end": end.isoformat(),
            "days": days,
            "totals": {key: round(value, 1) for key, value in totals.items()},
            "average": average,
        }
    ), 200
