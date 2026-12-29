"""ShoppingList model: one row = one grocery item for one user."""

from datetime import datetime

from extensions import db


class ShoppingList(db.Model):
    __tablename__ = "shopping_list"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    ingredient_name = db.Column(db.String(120), nullable=False)
    quantity = db.Column(db.String(60), nullable=False, default="")
    is_purchased = db.Column(db.Boolean, nullable=False, default=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)

    user = db.relationship("User", back_populates="shopping_items")

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "ingredient_name": self.ingredient_name,
            "quantity": self.quantity,
            "is_purchased": bool(self.is_purchased),
        }
