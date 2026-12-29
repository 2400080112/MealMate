"""Recipe model: the catalogue every user browses."""

import json
from datetime import datetime

from extensions import db


class Recipe(db.Model):
    __tablename__ = "recipes"

    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(150), nullable=False, index=True)
    description = db.Column(db.Text, nullable=False, default="")
    image_url = db.Column(db.String(300), nullable=False, default="/static/images/fallback.svg")

    cuisine = db.Column(db.String(60), nullable=False, index=True)        # e.g. South Indian
    category = db.Column(db.String(40), nullable=False, index=True)       # Breakfast/Lunch/Dinner/Snacks
    diet = db.Column(db.String(20), nullable=False, index=True)           # Vegetarian / Non-Vegetarian

    preparation_time = db.Column(db.Integer, nullable=False, default=0)   # minutes
    cooking_time = db.Column(db.Integer, nullable=False, default=0)       # minutes
    difficulty = db.Column(db.String(20), nullable=False, default="Easy")
    servings = db.Column(db.Integer, nullable=False, default=2)
    rating = db.Column(db.Float, nullable=False, default=4.0)

    # JSON stored as text: list of {"name", "amount", "unit"}
    ingredients = db.Column(db.Text, nullable=False, default="[]")
    # JSON stored as text: list of step strings
    instructions = db.Column(db.Text, nullable=False, default="[]")
    # JSON stored as text: {"calories": ..., "protein": ...}
    nutritional_information = db.Column(db.Text, nullable=False, default="{}")

    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)

    favorites = db.relationship(
        "Favorite", back_populates="recipe", cascade="all, delete-orphan", lazy="dynamic"
    )
    meal_plans = db.relationship(
        "MealPlan", back_populates="recipe", cascade="all, delete-orphan", lazy="dynamic"
    )

    # --- JSON helpers -----------------------------------------------------
    def ingredients_list(self) -> list:
        try:
            return json.loads(self.ingredients or "[]")
        except (ValueError, TypeError):
            return []

    def instructions_list(self) -> list:
        try:
            return json.loads(self.instructions or "[]")
        except (ValueError, TypeError):
            return []

    def nutrition_dict(self) -> dict:
        try:
            return json.loads(self.nutritional_information or "{}")
        except (ValueError, TypeError):
            return {}

    # --- serialisation ----------------------------------------------------
    def to_dict(self, full: bool = False, is_favorite: bool = None) -> dict:
        data = {
            "id": self.id,
            "title": self.title,
            "description": self.description,
            "image_url": self.image_url,
            "cuisine": self.cuisine,
            "category": self.category,
            "diet": self.diet,
            "preparation_time": self.preparation_time,
            "cooking_time": self.cooking_time,
            "total_time": (self.preparation_time or 0) + (self.cooking_time or 0),
            "difficulty": self.difficulty,
            "servings": self.servings,
            "rating": round(self.rating or 0, 1),
        }
        if is_favorite is not None:
            data["is_favorite"] = bool(is_favorite)
        if full:
            data["ingredients"] = self.ingredients_list()
            data["instructions"] = self.instructions_list()
            data["nutritional_information"] = self.nutrition_dict()
        return data

    def __repr__(self) -> str:  # pragma: no cover
        return f"<Recipe {self.title}>"
