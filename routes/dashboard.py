"""Dashboard summary API."""

from datetime import date, timedelta

from flask import Blueprint, jsonify

from models.favorite import Favorite
from models.meal_plan import MEAL_TYPES, MealPlan
from models.recipe import Recipe
from models.shopping_list import ShoppingList
from routes.helpers import current_user, login_required

dashboard_bp = Blueprint("dashboard_api", __name__, url_prefix="/api")

DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]


def _plan_summary(plan):
    return {
        "id": plan.id,
        "meal_date": plan.meal_date.isoformat(),
        "day_name": DAY_NAMES[plan.meal_date.weekday()],
        "meal_type": plan.meal_type,
        "recipe": plan.recipe.to_dict() if plan.recipe else None,
    }


@dashboard_bp.route("/dashboard", methods=["GET"])
@login_required
def dashboard():
    user = current_user()
    today = date.today()

    favorite_count = Favorite.query.filter_by(user_id=user.id).count()
    planned_count = MealPlan.query.filter_by(user_id=user.id).count()

    # --- upcoming meals (today onwards) ---------------------------------
    upcoming = (
        MealPlan.query.filter(
            MealPlan.user_id == user.id, MealPlan.meal_date >= today
        )
        .order_by(MealPlan.meal_date.asc(), MealPlan.meal_type.asc())
        .limit(6)
        .all()
    )

    # --- this week's plan (Monday to Sunday) ----------------------------
    week_start = today - timedelta(days=today.weekday())
    week_end = week_start + timedelta(days=6)
    week_plans = (
        MealPlan.query.filter(
            MealPlan.user_id == user.id,
            MealPlan.meal_date >= week_start,
            MealPlan.meal_date <= week_end,
        ).all()
    )
    by_slot = {(p.meal_date, p.meal_type): p for p in week_plans}

    week_overview = []
    for offset in range(7):
        day = week_start + timedelta(days=offset)
        meals = {
            meal_type: (
                by_slot[(day, meal_type)].recipe.title
                if (day, meal_type) in by_slot and by_slot[(day, meal_type)].recipe
                else None
            )
            for meal_type in MEAL_TYPES
        }
        week_overview.append(
            {
                "date": day.isoformat(),
                "day_name": DAY_NAMES[offset],
                "short_date": day.strftime("%d %b"),
                "is_today": day == today,
                "meal_count": sum(1 for value in meals.values() if value),
                "meals": meals,
            }
        )

    today_meals = {
        meal_type: (
            _plan_summary(by_slot[(today, meal_type)])
            if (today, meal_type) in by_slot
            else None
        )
        for meal_type in MEAL_TYPES
    }

    # --- shopping list progress -----------------------------------------
    shopping_items = ShoppingList.query.filter_by(user_id=user.id).all()
    purchased = sum(1 for i in shopping_items if i.is_purchased)

    recent_favorites = (
        Favorite.query.filter_by(user_id=user.id)
        .order_by(Favorite.created_at.desc())
        .limit(4)
        .all()
    )

    return jsonify(
        {
            "user": user.to_dict(),
            "today_date": today.isoformat(),
            "stats": {
                "total_recipes": Recipe.query.count(),
                "favorite_count": favorite_count,
                "planned_meals_count": planned_count,
            },
            "today_meals": today_meals,
            "week_overview": week_overview,
            "upcoming_meals": [_plan_summary(p) for p in upcoming],
            "shopping_summary": {
                "total": len(shopping_items),
                "purchased": purchased,
                "remaining": len(shopping_items) - purchased,
                "items": [i.to_dict() for i in shopping_items if not i.is_purchased][:8],
            },
            "recent_favorites": [
                f.recipe.to_dict(is_favorite=True) for f in recent_favorites if f.recipe
            ],
        }
    ), 200
