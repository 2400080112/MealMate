# MealMate – Testing Report

**Test environment:** Python 3.12, Flask 3.0.3, Flask-SQLAlchemy 3.1.1, SQLAlchemy 2.0.36, SQLite
**Automated test file:** `tests/test_api.py` (33 tests)
**Command:** `python -m unittest discover -s tests -v`

**Result: 33 / 33 passed (OK).**

---

## 1. Automated tests

| # | Test | What it proves | Result |
|---|------|----------------|--------|
| 1 | `test_register_success` | New user gets 201 and is stored | PASS |
| 2 | `test_register_duplicate_email` | Same email twice → 409 | PASS |
| 3 | `test_register_validation` | Short username / bad email / short password → 400 with field errors | PASS |
| 4 | `test_password_is_hashed` | `password_hash` is not the plain password, `check_password` works | PASS |
| 5 | `test_login_and_me` | Login works, `/api/me` returns the user | PASS |
| 6 | `test_login_invalid` | Wrong password → 401 | PASS |
| 7 | `test_logout_clears_session` | After logout `/api/me` → 401 | PASS |
| 8 | `test_protected_endpoints_require_login` | favorites, meal-plans, shopping-list, dashboard → 401 without login | PASS |
| 9 | `test_recipe_list_and_pagination` | 28 recipes, `per_page` respected | PASS |
| 10 | `test_recipe_filters` | diet / category / cuisine / max_time filters return only matching rows | PASS |
| 11 | `test_recipe_search` | Search by name and by ingredient (`toor dal`), empty term → 400 | PASS |
| 12 | `test_recipe_details` | Details include ingredients, instructions, nutrition | PASS |
| 13 | `test_recipe_not_found` | Unknown id → 404 | PASS |
| 14 | `test_recipe_meta` | Cuisine and category lists for the filter dropdowns | PASS |
| 15 | `test_favorites_flow` | Add → 201, duplicate → 409, list → 1 item, `is_favorite` true, delete → 200, delete again → 404 | PASS |
| 16 | `test_favorite_unknown_recipe` | Favourite on a missing recipe → 404 | PASS |
| 17 | `test_meal_plan_crud` | Create, slot clash 409, bad meal type 400, bad date 400, update (PUT), week grid, delete | PASS |
| 18 | `test_meal_plan_unknown_recipe` | Plan a missing recipe → 404 | PASS |
| 19 | `test_shopping_list_generation_combines_ingredients` | Two Masala Dosa meals → Onion "2 medium", Potato "6 medium" (duplicates combined) | PASS |
| 20 | `test_shopping_list_without_meals` | Generate with no meal plan → 400 with a helpful message | PASS |
| 21 | `test_shopping_item_toggle_and_delete` | Mark purchased → purchased = 1, remaining = 0; delete → 404 afterwards | PASS |
| 22 | `test_dashboard` | Counts (recipes / favorites / planned meals) are correct | PASS |
| 23 | `test_user_data_is_isolated` | User 2 sees 0 favourites, 0 plans, 0 items and cannot delete User 1's plan | PASS |
| 24 | `test_public_pages_render` | `/`, `/recipes`, `/recipes/1`, `/login`, `/register` return 200 | PASS |
| 25 | `test_protected_pages_redirect_to_login` | `/dashboard`, `/favorites`, `/meal-planner`, `/shopping-list` → 302 to `/login` | PASS |
| 26 | `test_protected_pages_open_when_logged_in` | The same pages return 200 after login | PASS |
| 27 | `test_recipe_difficulty_and_cuisine_group_filters` | `difficulty=Easy/Hard` and `cuisine_group=indian/international` return only matching rows | PASS |
| 28 | `test_combined_filters_work_together` | diet + meal + cuisine group + difficulty applied together | PASS |
| 29 | `test_search_is_case_insensitive` | `paneer`, `PANEER` and `PaNeEr` return the same total | PASS |
| 30 | `test_shopping_keeps_different_units_separate` | Masala Dosa (2 tbsp oil) + Medu Vada (500 ml oil) stay two rows: `2 tbsp`, `500 ml` | PASS |
| 31 | `test_clear_shopping_list` | `DELETE /api/shopping-list` removes all items and reports the count | PASS |
| 32 | `test_clear_shopping_list_does_not_touch_other_users` | Clearing as user 2 leaves user 1's list intact | PASS |
| 33 | `test_dashboard_today_and_week_overview` | `today_meals` and the 7-cell `week_overview` reflect a planned Dinner | PASS |

Each test starts from a clean, freshly seeded database, so the tests do not depend on each other.

---

## 2. Manual / browser testing (real server + headless Chrome)

The app was started with `python app.py` and driven through a real browser at 1280×900 and
390×844 (mobile). Console errors: **none**.

| Step | Action | Expected | Observed |
|------|--------|----------|----------|
| 1 | Open `/` | Hero, search box, featured recipes load | ✅ 6 featured cards loaded |
| 2 | Register a new user | Redirect to `/dashboard` | ✅ |
| 3 | Open `/recipes` | 12 cards on page 1, "Showing 12 of 28 recipes" | ✅ |
| 3a | Filter Cuisine type = Indian → Difficulty = Easy | 21 → 12 recipes; cuisine list narrows to North/South Indian | ✅ |
| 3b | Clear filters, search "PANEER" | 2 recipes (case-insensitive search) | ✅ |
| 4 | Click a recipe card | Details page opens (Hyderabadi Chicken Biryani) | ✅ |
| 5 | Click "Add to favorites" | Button changes to "Remove from favorites" + toast | ✅ |
| 6 | Click "Add to meal plan" → choose day + meal → confirm | Toast "…added to Breakfast", modal closes | ✅ |
| 7 | Open `/favorites` | 1 saved recipe shown | ✅ |
| 8 | Open `/meal-planner` | 7 day cards × 4 slots, today highlighted | ✅ |
| 9 | Click "Add meal" → pick a recipe from the modal | Slot fills, "Meal added to your plan" | ✅ |
| 10 | Open `/shopping-list` → "Generate from meal plan" | 10 combined items appear | ✅ |
| 11 | Tick one item | Progress becomes "1 of 10 items purchased", item struck through | ✅ |
| 12 | Open `/dashboard` | 28 recipes · 1 favourite · 2 planned meals · 9 items to buy | ✅ |
| 13 | Mobile 390 px: home + recipes | Hamburger menu, single column, filters stack | ✅ |
| 14 | Day 3: homepage | 6 category tiles (Breakfast, Lunch, Dinner, Snacks, Healthy Food, Vegetarian), Explore Recipes + Plan Your Meals buttons | ✅ |
| 15 | Day 3: dashboard | Today's meals (4 rows), This week at a glance (7 cells, today highlighted), quick navigation | ✅ |
| 16 | Day 3: shopping list | Sections "To buy 17" and "Purchased 1" after ticking one item | ✅ |
| 17 | Day 3: clear list | Confirm dialog → list empties, empty state shown | ✅ |
| 18 | Day 3: logout | Logout → `/dashboard` redirects to `/login` | ✅ |
| 19 | Day 3: mobile dashboard | Stat cards in 2 columns, today's meals readable, week strip wraps to 4 columns | ✅ |
| 20 | Day 3: console | Only one expected 409 message (deliberately adding a meal to a slot that already had one) — the UI showed the conflict toast | ✅ |

---

## 3. Persistence check

1. Register, add a favourite and a meal plan.
2. Stop the server with `Ctrl + C`.
3. Run `python app.py` again and log in.

The favourite, the meal plan and the shopping list are still there, because everything is stored
in `instance/mealmate.db` (SQLite file), not in memory. The sample recipes are **not** duplicated:
`seed_recipes()` only inserts when the `recipes` table is empty.

---

## 4. Known limitations (honest notes for the viva)

- Recipe images are local SVG illustrations (no external downloads), so the project also works offline.
- Bootstrap CSS/icons/font are loaded from a CDN, so the first load needs an internet connection.
- `SECRET_KEY` uses a development default – change it in `config.py` (or set the `SECRET_KEY`
  environment variable) before deploying anywhere.
- One recipe per meal slot per day is enforced by a unique constraint; "edit" replaces the recipe.
- Passwords are hashed with Werkzeug; there is no password-reset email (out of scope for this project).
