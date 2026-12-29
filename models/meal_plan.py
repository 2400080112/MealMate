"""MealPlan model: a recipe planned on a date for a meal slot."""

from extensions import db

MEAL_TYPES = ("Breakfast", "Lunch", "Dinner", "Snacks")


class MealPlan(db.Model):
    __tablename__ = "meal_plans"
    __table_args__ = (
        # One recipe per meal slot per user (Monday Lunch, etc.)
        db.UniqueConstraint("user_id", "meal_date", "meal_type", name="uq_mealplan_slot"),
    )

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    recipe_id = db.Column(db.Integer, db.ForeignKey("recipes.id"), nullable=False, index=True)
    meal_date = db.Column(db.Date, nullable=False, index=True)
    meal_type = db.Column(db.String(20), nullable=False)

    user = db.relationship("User", back_populates="meal_plans")
    recipe = db.relationship("Recipe", back_populates="meal_plans")

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "recipe_id": self.recipe_id,
            "meal_date": self.meal_date.isoformat() if self.meal_date else None,
            "meal_type": self.meal_type,
            "recipe": self.recipe.to_dict() if self.recipe else None,
        }
