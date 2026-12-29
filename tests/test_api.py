"""Automated API tests for MealMate.

Run from the project folder:
    python -m unittest discover -s tests -v
"""

import os
import sys
import tempfile
import unittest

# Point the app at a throw-away SQLite file BEFORE importing it.
_TMP_DIR = tempfile.mkdtemp(prefix="mealmate_test_")
os.environ["DATABASE_URL"] = "sqlite:///" + os.path.join(_TMP_DIR, "test_mealmate.db")

PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if PROJECT_ROOT not in sys.path:
    sys.path.insert(0, PROJECT_ROOT)

from app import create_app  # noqa: E402
from extensions import db  # noqa: E402
from seed_data import seed_recipes  # noqa: E402


class MealMateTestCase(unittest.TestCase):
    def setUp(self):
        self.app = create_app()
        self.app.config["TESTING"] = True
        self.ctx = self.app.app_context()
        self.ctx.push()
        db.drop_all()
        db.create_all()
        seed_recipes()
        self.client = self.app.test_client()

    def tearDown(self):
        db.session.remove()
        db.drop_all()
        self.ctx.pop()

    # ---------- helpers ----------
    def register(self, username="Test User", email="test@example.com", password="secret123"):
        return self.client.post(
            "/api/register", json={"username": username, "email": email, "password": password}
        )

    def logout(self):
        return self.client.post("/api/logout")

    # ---------- 1. authentication ----------
    def test_register_success(self):
        res = self.register()
        self.assertEqual(res.status_code, 201)
        self.assertEqual(res.get_json()["user"]["email"], "test@example.com")

    def test_register_duplicate_email(self):
        self.register()
        res = self.register(username="Another", email="test@example.com")
        self.assertEqual(res.status_code, 409)

    def test_register_validation(self):
        res = self.client.post("/api/register", json={"username": "ab", "email": "bad", "password": "123"})
        self.assertEqual(res.status_code, 400)
        self.assertIn("errors", res.get_json())

    def test_session_endpoint(self):
        res = self.client.get("/api/session")
        self.assertEqual(res.status_code, 200)
        self.assertIsNone(res.get_json()["user"])

        self.register()
        res = self.client.get("/api/session")
        self.assertEqual(res.get_json()["user"]["email"], "test@example.com")

    def test_login_and_me(self):
        self.register()
        self.logout()
        res = self.client.post("/api/login", json={"email": "test@example.com", "password": "secret123"})
        self.assertEqual(res.status_code, 200)
        me = self.client.get("/api/me")
        self.assertEqual(me.status_code, 200)
        self.assertEqual(me.get_json()["user"]["username"], "Test User")

    def test_login_invalid(self):
        self.register()
        self.logout()
        res = self.client.post("/api/login", json={"email": "test@example.com", "password": "wrong"})
        self.assertEqual(res.status_code, 401)

    def test_logout_clears_session(self):
        self.register()
        self.assertEqual(self.client.get("/api/me").status_code, 200)
        self.logout()
        self.assertEqual(self.client.get("/api/me").status_code, 401)

    def test_protected_endpoints_require_login(self):
        for url in ("/api/favorites", "/api/meal-plans", "/api/shopping-list", "/api/dashboard"):
            self.assertEqual(self.client.get(url).status_code, 401, url)

    def test_password_is_hashed(self):
        from models.user import User

        self.register()
        user = User.query.filter_by(email="test@example.com").first()
        self.assertNotEqual(user.password_hash, "secret123")
        self.assertTrue(user.check_password("secret123"))

    # ---------- 2. recipe discovery ----------
    def test_recipe_list_and_pagination(self):
        res = self.client.get("/api/recipes?per_page=5")
        data = res.get_json()
        self.assertEqual(res.status_code, 200)
        self.assertEqual(len(data["recipes"]), 5)
        self.assertGreaterEqual(data["total"], 25)

    def test_recipe_filters(self):
        veg = self.client.get("/api/recipes?diet=Vegetarian&per_page=50").get_json()
        self.assertTrue(all(r["diet"] == "Vegetarian" for r in veg["recipes"]))

        breakfast = self.client.get("/api/recipes?category=Breakfast&per_page=50").get_json()
        self.assertTrue(all(r["category"] == "Breakfast" for r in breakfast["recipes"]))
        self.assertGreater(len(breakfast["recipes"]), 0)

        quick = self.client.get("/api/recipes?max_time=20&per_page=50").get_json()
        self.assertTrue(all(r["total_time"] <= 20 for r in quick["recipes"]))

        indian = self.client.get("/api/recipes?cuisine=South Indian&per_page=50").get_json()
        self.assertTrue(all(r["cuisine"] == "South Indian" for r in indian["recipes"]))

    def test_recipe_search(self):
        res = self.client.get("/api/recipes/search?q=paneer")
        data = res.get_json()
        self.assertEqual(res.status_code, 200)
        self.assertGreater(data["total"], 0)
        self.assertTrue(all("paneer" in r["title"].lower() or "paneer" in r["description"].lower()
                            for r in data["recipes"]))

        # search by an ingredient
        res = self.client.get("/api/recipes/search?q=toor dal")
        self.assertEqual(res.status_code, 200)
        self.assertGreater(res.get_json()["total"], 0)

        # empty search term is rejected
        self.assertEqual(self.client.get("/api/recipes/search?q=").status_code, 400)

    def test_recipe_details(self):
        recipe_id = self.client.get("/api/recipes?per_page=1").get_json()["recipes"][0]["id"]
        res = self.client.get(f"/api/recipes/{recipe_id}")
        recipe = res.get_json()["recipe"]
        self.assertEqual(res.status_code, 200)
        self.assertIn("ingredients", recipe)
        self.assertIn("instructions", recipe)
        self.assertIn("nutritional_information", recipe)
        self.assertGreater(len(recipe["ingredients"]), 0)
        self.assertGreater(len(recipe["instructions"]), 0)

    def test_recipe_not_found(self):
        self.assertEqual(self.client.get("/api/recipes/99999").status_code, 404)

    def test_recipe_meta(self):
        meta = self.client.get("/api/recipes/meta").get_json()
        self.assertIn("South Indian", meta["cuisines"])
        self.assertEqual(meta["categories"][0], "Breakfast")
        self.assertEqual(meta["difficulties"], ["Easy", "Medium", "Hard"])
        self.assertIn("South Indian", meta["cuisine_groups"]["Indian"])
        self.assertNotIn("South Indian", meta["cuisine_groups"]["International"])

    def test_recipe_difficulty_and_cuisine_group_filters(self):
        easy = self.client.get("/api/recipes?difficulty=Easy&per_page=50").get_json()
        self.assertGreater(len(easy["recipes"]), 0)
        self.assertTrue(all(r["difficulty"] == "Easy" for r in easy["recipes"]))

        hard = self.client.get("/api/recipes?difficulty=Hard&per_page=50").get_json()
        self.assertGreater(len(hard["recipes"]), 0)
        self.assertTrue(all(r["difficulty"] == "Hard" for r in hard["recipes"]))

        indian = self.client.get("/api/recipes?cuisine_group=indian&per_page=50").get_json()
        self.assertGreater(len(indian["recipes"]), 0)
        self.assertTrue(all(r["cuisine"] in ("South Indian", "North Indian") for r in indian["recipes"]))

        intl = self.client.get("/api/recipes?cuisine_group=international&per_page=50").get_json()
        self.assertGreater(len(intl["recipes"]), 0)
        self.assertTrue(all(r["cuisine"] not in ("South Indian", "North Indian") for r in intl["recipes"]))

    def test_combined_filters_work_together(self):
        data = self.client.get(
            "/api/recipes?diet=Vegetarian&category=Dinner&cuisine_group=indian&difficulty=Easy&per_page=50"
        ).get_json()
        self.assertTrue(
            all(
                r["diet"] == "Vegetarian"
                and r["category"] == "Dinner"
                and r["difficulty"] == "Easy"
                and r["cuisine"] in ("South Indian", "North Indian")
                for r in data["recipes"]
            )
        )

    def test_search_is_case_insensitive(self):
        lower = self.client.get("/api/recipes/search?q=paneer").get_json()["total"]
        upper = self.client.get("/api/recipes/search?q=PANEER").get_json()["total"]
        mixed = self.client.get("/api/recipes/search?q=PaNeEr").get_json()["total"]
        self.assertGreater(lower, 0)
        self.assertEqual(lower, upper)
        self.assertEqual(lower, mixed)

    # ---------- 3. favorites ----------
    def test_favorites_flow(self):
        self.register()
        recipe_id = self.client.get("/api/recipes?per_page=1").get_json()["recipes"][0]["id"]

        add = self.client.post(f"/api/favorites/{recipe_id}")
        self.assertEqual(add.status_code, 201)

        # no duplicates
        self.assertEqual(self.client.post(f"/api/favorites/{recipe_id}").status_code, 409)

        listing = self.client.get("/api/favorites").get_json()
        self.assertEqual(listing["total"], 1)
        self.assertEqual(listing["favorites"][0]["id"], recipe_id)

        # the flag shows up in recipe details
        detail = self.client.get(f"/api/recipes/{recipe_id}").get_json()["recipe"]
        self.assertTrue(detail["is_favorite"])

        delete = self.client.delete(f"/api/favorites/{recipe_id}")
        self.assertEqual(delete.status_code, 200)
        self.assertEqual(self.client.get("/api/favorites").get_json()["total"], 0)
        self.assertEqual(self.client.delete(f"/api/favorites/{recipe_id}").status_code, 404)

    def test_favorite_unknown_recipe(self):
        self.register()
        self.assertEqual(self.client.post("/api/favorites/99999").status_code, 404)

    # ---------- 4. meal planner ----------
    def test_meal_plan_crud(self):
        self.register()
        recipe_id = self.client.get("/api/recipes?per_page=1").get_json()["recipes"][0]["id"]

        create = self.client.post("/api/meal-plans", json={
            "recipe_id": recipe_id, "meal_date": "2026-01-05", "meal_type": "Lunch"
        })
        self.assertEqual(create.status_code, 201)
        plan_id = create.get_json()["meal_plan"]["id"]

        # same slot again is rejected
        clash = self.client.post("/api/meal-plans", json={
            "recipe_id": recipe_id, "meal_date": "2026-01-05", "meal_type": "Lunch"
        })
        self.assertEqual(clash.status_code, 409)

        # invalid meal type / date
        self.assertEqual(self.client.post("/api/meal-plans", json={
            "recipe_id": recipe_id, "meal_date": "2026-01-05", "meal_type": "Brunch"
        }).status_code, 400)
        self.assertEqual(self.client.post("/api/meal-plans", json={
            "recipe_id": recipe_id, "meal_date": "05-01-2026", "meal_type": "Lunch"
        }).status_code, 400)

        # update to a different recipe and slot
        other = self.client.get("/api/recipes?per_page=2").get_json()["recipes"][1]["id"]
        update = self.client.put(f"/api/meal-plans/{plan_id}", json={
            "recipe_id": other, "meal_type": "Dinner"
        })
        self.assertEqual(update.status_code, 200)
        self.assertEqual(update.get_json()["meal_plan"]["meal_type"], "Dinner")
        self.assertEqual(update.get_json()["meal_plan"]["recipe_id"], other)

        # week view
        week = self.client.get("/api/meal-plans/week?start=2026-01-05").get_json()
        self.assertEqual(len(week["days"]), 7)
        self.assertEqual(week["days"][0]["day_name"], "Monday")
        self.assertIsNotNone(week["days"][0]["meals"]["Dinner"])
        self.assertIsNone(week["days"][0]["meals"]["Lunch"])

        # delete
        self.assertEqual(self.client.delete(f"/api/meal-plans/{plan_id}").status_code, 200)
        self.assertEqual(self.client.delete(f"/api/meal-plans/{plan_id}").status_code, 404)

    def test_meal_plan_unknown_recipe(self):
        self.register()
        res = self.client.post("/api/meal-plans", json={
            "recipe_id": 99999, "meal_date": "2026-01-05", "meal_type": "Lunch"
        })
        self.assertEqual(res.status_code, 404)

    # ---------- 5. shopping list ----------
    def test_shopping_list_generation_combines_ingredients(self):
        self.register()
        # Masala Dosa has "Onion 1 medium" and "Potato 3 medium"
        dosa_id = self.client.get("/api/recipes/search?q=masala dosa").get_json()["recipes"][0]["id"]

        for day in ("2026-01-05", "2026-01-06"):
            self.assertEqual(self.client.post("/api/meal-plans", json={
                "recipe_id": dosa_id, "meal_date": day, "meal_type": "Lunch"
            }).status_code, 201)

        gen = self.client.post("/api/shopping-list", json={})
        self.assertEqual(gen.status_code, 200)
        items = {i["ingredient_name"]: i["quantity"] for i in gen.get_json()["items"]}
        self.assertEqual(items["Onion"], "2 medium")   # 1 medium + 1 medium
        self.assertEqual(items["Potato"], "6 medium")  # 3 medium + 3 medium

    def test_shopping_list_without_meals(self):
        self.register()
        res = self.client.post("/api/shopping-list", json={})
        self.assertEqual(res.status_code, 400)

    def test_shopping_item_toggle_and_delete(self):
        self.register()
        add = self.client.post("/api/shopping-list", json={"ingredient_name": "Milk", "quantity": "1 L"})
        self.assertEqual(add.status_code, 201)
        item_id = add.get_json()["item"]["id"]

        put = self.client.put(f"/api/shopping-list/{item_id}", json={"is_purchased": True})
        self.assertEqual(put.status_code, 200)
        self.assertTrue(put.get_json()["item"]["is_purchased"])

        listing = self.client.get("/api/shopping-list").get_json()
        self.assertEqual(listing["purchased"], 1)
        self.assertEqual(listing["remaining"], 0)

        self.assertEqual(self.client.delete(f"/api/shopping-list/{item_id}").status_code, 200)
        self.assertEqual(self.client.delete(f"/api/shopping-list/{item_id}").status_code, 404)

    # ---------- 6. dashboard ----------
    def test_dashboard(self):
        self.register()
        recipe_id = self.client.get("/api/recipes?per_page=1").get_json()["recipes"][0]["id"]
        self.client.post(f"/api/favorites/{recipe_id}")
        self.client.post("/api/meal-plans", json={
            "recipe_id": recipe_id, "meal_date": "2026-12-31", "meal_type": "Dinner"
        })

        res = self.client.get("/api/dashboard")
        data = res.get_json()
        self.assertEqual(res.status_code, 200)
        self.assertEqual(data["stats"]["favorite_count"], 1)
        self.assertEqual(data["stats"]["planned_meals_count"], 1)
        self.assertGreaterEqual(data["stats"]["total_recipes"], 25)

    # ---------- 7. user isolation ----------
    def test_user_data_is_isolated(self):
        self.register(username="User One", email="one@example.com")
        recipe_id = self.client.get("/api/recipes?per_page=1").get_json()["recipes"][0]["id"]
        self.client.post(f"/api/favorites/{recipe_id}")
        self.client.post("/api/meal-plans", json={
            "recipe_id": recipe_id, "meal_date": "2026-01-05", "meal_type": "Lunch"
        })
        self.client.post("/api/shopping-list", json={"ingredient_name": "Salt", "quantity": "1 kg"})
        plan_id = self.client.get("/api/meal-plans").get_json()["meal_plans"][0]["id"]

        self.logout()
        self.register(username="User Two", email="two@example.com")

        self.assertEqual(self.client.get("/api/favorites").get_json()["total"], 0)
        self.assertEqual(self.client.get("/api/meal-plans").get_json()["total"], 0)
        self.assertEqual(self.client.get("/api/shopping-list").get_json()["total"], 0)
        # cannot delete someone else's plan
        self.assertEqual(self.client.delete(f"/api/meal-plans/{plan_id}").status_code, 404)

    # ---------- 7b. Day 3: shopping list extras + dashboard ----------
    def test_shopping_keeps_different_units_separate(self):
        self.register()
        dosa = self.client.get("/api/recipes/search?q=masala dosa").get_json()["recipes"][0]["id"]
        vada = self.client.get("/api/recipes/search?q=medu vada").get_json()["recipes"][0]["id"]
        self.client.post("/api/meal-plans", json={"recipe_id": dosa, "meal_date": "2026-02-02", "meal_type": "Lunch"})
        self.client.post("/api/meal-plans", json={"recipe_id": vada, "meal_date": "2026-02-03", "meal_type": "Snacks"})

        gen = self.client.post("/api/shopping-list", json={}).get_json()
        oil = sorted(i["quantity"] for i in gen["items"] if i["ingredient_name"] == "Oil")
        # Masala Dosa uses 2 tbsp of oil, Medu Vada uses 500 ml -> must stay separate
        self.assertEqual(oil, ["2 tbsp", "500 ml"])

    def test_clear_shopping_list(self):
        self.register()
        self.client.post("/api/shopping-list", json={"ingredient_name": "Milk", "quantity": "1 L"})
        self.client.post("/api/shopping-list", json={"ingredient_name": "Sugar", "quantity": "500 g"})

        res = self.client.delete("/api/shopping-list")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.get_json()["deleted"], 2)
        self.assertEqual(self.client.get("/api/shopping-list").get_json()["total"], 0)

    def test_clear_shopping_list_does_not_touch_other_users(self):
        self.register(username="User One", email="one@example.com")
        self.client.post("/api/shopping-list", json={"ingredient_name": "Milk", "quantity": "1 L"})
        self.logout()

        self.register(username="User Two", email="two@example.com")
        self.client.post("/api/shopping-list", json={"ingredient_name": "Bread", "quantity": "1"})
        self.client.delete("/api/shopping-list")
        self.logout()

        self.client.post("/api/login", json={"email": "one@example.com", "password": "secret123"})
        self.assertEqual(self.client.get("/api/shopping-list").get_json()["total"], 1)

    def test_dashboard_today_and_week_overview(self):
        from datetime import date

        self.register()
        today = date.today().isoformat()
        recipe_id = self.client.get("/api/recipes?per_page=1").get_json()["recipes"][0]["id"]
        self.client.post("/api/meal-plans", json={
            "recipe_id": recipe_id, "meal_date": today, "meal_type": "Dinner"
        })

        data = self.client.get("/api/dashboard").get_json()
        self.assertEqual(data["today_date"], today)
        self.assertIsNotNone(data["today_meals"]["Dinner"])
        self.assertEqual(data["today_meals"]["Dinner"]["recipe"]["id"], recipe_id)
        self.assertIsNone(data["today_meals"]["Breakfast"])

        self.assertEqual(len(data["week_overview"]), 7)
        today_cell = [d for d in data["week_overview"] if d["is_today"]][0]
        self.assertEqual(today_cell["meal_count"], 1)
        self.assertIsNotNone(today_cell["meals"]["Dinner"])

    # ---------- 8. API plumbing (the frontend is a separate React app) ----------
    def test_root_answers_with_api_info_or_the_built_react_app(self):
        res = self.client.get("/")
        self.assertEqual(res.status_code, 200)
        self.assertTrue(res.is_json or b'id="root"' in res.data)

    def test_health_endpoint(self):
        res = self.client.get("/api/health")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.get_json()["status"], "ok")

    def test_unknown_api_path_returns_json_404(self):
        res = self.client.get("/api/does-not-exist")
        self.assertEqual(res.status_code, 404)
        self.assertIn("error", res.get_json())

    def test_wrong_method_returns_json_405(self):
        res = self.client.delete("/api/recipes")
        self.assertEqual(res.status_code, 405)
        self.assertIn("error", res.get_json())

    def test_static_recipe_image_is_served(self):
        res = self.client.get("/static/images/masala-dosa.svg")
        self.assertEqual(res.status_code, 200)
        self.assertIn(b"svg", res.data[:200])


    # ---------- 9. Smart Kitchen ----------
    def test_similar_recipes(self):
        res = self.client.get("/api/recipes/1/similar")
        self.assertEqual(res.status_code, 200)
        recipes = res.get_json()["recipes"]
        self.assertGreater(len(recipes), 0)
        self.assertLessEqual(len(recipes), 4)
        self.assertNotIn(1, [r["id"] for r in recipes])
        self.assertIn("shared_ingredients", recipes[0])

    def test_similar_recipes_unknown(self):
        self.assertEqual(self.client.get("/api/recipes/99999/similar").status_code, 404)

    def test_pantry_match(self):
        res = self.client.post("/api/pantry/match", json={"ingredients": "onion, tomato, rice"})
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertGreater(data["total"], 0)

        first = data["recipes"][0]
        self.assertGreaterEqual(first["match_percent"], 25)
        self.assertGreaterEqual(len(first["matched"]), 2)

        percents = [r["match_percent"] for r in data["recipes"]]
        self.assertEqual(percents, sorted(percents, reverse=True))

        titles = [r["title"] for r in data["recipes"]]
        self.assertIn("Dal Tadka", titles)  # uses onion + tomato

    def test_pantry_match_validation(self):
        res = self.client.post("/api/pantry/match", json={"ingredients": []})
        self.assertEqual(res.status_code, 400)

    def test_smart_plan_fills_week(self):
        self.register()
        res = self.client.post("/api/smart-plan", json={"start_date": "2026-03-02"})
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.get_json()["filled"], 28)  # 7 days x 4 meals

        week = self.client.get("/api/meal-plans/week?start=2026-03-02").get_json()
        counts = [sum(1 for meal in d["meals"].values() if meal) for d in week["days"]]
        self.assertEqual(counts, [4, 4, 4, 4, 4, 4, 4])

        breakfasts = [d["meals"]["Breakfast"]["recipe"]["category"] for d in week["days"]]
        self.assertTrue(any(c == "Breakfast" for c in breakfasts))

    def test_smart_plan_keeps_existing_meals(self):
        self.register()
        recipe_id = self.client.get("/api/recipes?per_page=1").get_json()["recipes"][0]["id"]
        self.client.post("/api/meal-plans", json={
            "recipe_id": recipe_id, "meal_date": "2026-03-02", "meal_type": "Lunch"
        })

        res = self.client.post("/api/smart-plan", json={"start_date": "2026-03-02"})
        self.assertEqual(res.get_json()["kept"], 1)
        self.assertEqual(res.get_json()["filled"], 27)

        week = self.client.get("/api/meal-plans/week?start=2026-03-02").get_json()
        self.assertEqual(week["days"][0]["meals"]["Lunch"]["recipe"]["id"], recipe_id)

    def test_smart_plan_respects_diet_and_time(self):
        self.register()
        self.client.post("/api/smart-plan", json={
            "start_date": "2026-03-02", "diet": "Vegetarian", "max_time": 30
        })
        plans = self.client.get("/api/meal-plans?start=2026-03-02&end=2026-03-08").get_json()["meal_plans"]
        self.assertGreater(len(plans), 0)
        for plan in plans:
            self.assertEqual(plan["recipe"]["diet"], "Vegetarian")
            self.assertLessEqual(plan["recipe"]["total_time"], 30)

    def test_smart_plan_requires_login(self):
        self.assertEqual(self.client.post("/api/smart-plan", json={}).status_code, 401)

    def test_nutrition_week(self):
        self.register()
        self.client.post("/api/smart-plan", json={"start_date": "2026-03-02"})
        data = self.client.get("/api/nutrition/week?start=2026-03-02").get_json()
        self.assertEqual(len(data["days"]), 7)
        self.assertGreater(data["days"][0]["calories"], 0)
        self.assertGreater(data["average"]["calories"], 0)
        self.assertEqual(len(data["totals"]), 4)

    def test_add_recipe_ingredients_to_shopping_list(self):
        self.register()
        res = self.client.post("/api/shopping-list/recipe/1", json={})
        self.assertEqual(res.status_code, 200)
        self.assertGreater(res.get_json()["added"], 0)
        # calling again adds nothing new
        self.assertEqual(self.client.post("/api/shopping-list/recipe/1", json={}).get_json()["added"], 0)

    def test_add_only_missing_ingredients(self):
        self.register()
        res = self.client.post("/api/shopping-list/recipe/1", json={"only": ["Salt"]})
        self.assertEqual(res.get_json()["added"], 1)
        items = self.client.get("/api/shopping-list").get_json()["items"]
        self.assertEqual([i["ingredient_name"] for i in items], ["Salt"])


if __name__ == "__main__":
    unittest.main(verbosity=2)
