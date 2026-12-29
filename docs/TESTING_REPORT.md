# MealMate – Testing Report

**Environment:** Java 17 · Spring Boot 3.3.5 · Spring Data JPA (Hibernate 6) · MySQL 8 (connector-j) · JUnit 5 + MockMvc + H2 ·
Node 20 · React 18 · Vite 5.4 · Bootstrap 5.3

**Automated test file:** `src/test/java/com/mealmate/MealMateApiTests.java` (56 tests)
**Command:** `mvn test`
**Result: 56 / 56 passed (OK).**

The tests start Spring Boot with the `test` profile, which points the datasource at an in-memory
H2 database in MySQL mode (`src/test/resources/application-test.properties`). They therefore run
anywhere (no MySQL needed) and never touch the real `mealmate` database. The application code
itself is the same — Hibernate generates the SQL for whichever database is configured.

---

## 1. Automated tests

| # | Test | What it proves | Result |
|---|------|----------------|--------|
| 1 | `test_register_success` | New user gets 201 and is stored | PASS |
| 2 | `test_register_duplicate_email` | Same email twice → 409 | PASS |
| 3 | `test_register_validation` | Short username / bad email / short password → 400 with field errors | PASS |
| 4 | `test_session_endpoint` | `/api/session` → `user: null` logged out, the user when logged in | PASS |
| 5 | `test_login_and_me` | Login works, `/api/me` returns the user | PASS |
| 6 | `test_login_invalid` | Wrong password → 401 | PASS |
| 7 | `test_logout_clears_session` | After logout `/api/me` → 401 | PASS |
| 8 | `test_protected_endpoints_require_login` | favorites, meal-plans, shopping-list, dashboard → 401 without login | PASS |
| 9 | `test_password_is_hashed` | `password_hash` is not the plain password, `check_password` works | PASS |
| 10 | `test_recipe_list_and_pagination` | 28 recipes, `per_page` respected | PASS |
| 11 | `test_recipe_filters` | diet / category / cuisine / max_time filters return only matching rows | PASS |
| 12 | `test_recipe_search` | Search by name and by ingredient (`toor dal`), empty term → 400 | PASS |
| 13 | `test_recipe_details` | Details include ingredients, instructions, nutrition | PASS |
| 14 | `test_recipe_not_found` | Unknown id → 404 | PASS |
| 15 | `test_recipe_meta` | Cuisines, cuisine groups, categories, difficulties for the filters | PASS |
| 16 | `test_recipe_difficulty_and_cuisine_group_filters` | `difficulty=Easy/Hard` and `cuisine_group=indian/international` | PASS |
| 17 | `test_combined_filters_work_together` | diet + meal + cuisine group + difficulty together | PASS |
| 18 | `test_search_is_case_insensitive` | `paneer`, `PANEER`, `PaNeEr` return the same total | PASS |
| 19 | `test_favorites_flow` | Add → 201, duplicate → 409, list, `is_favorite`, delete → 200, delete again → 404 | PASS |
| 20 | `test_favorite_unknown_recipe` | Favourite on a missing recipe → 404 | PASS |
| 21 | `test_meal_plan_crud` | Create, slot clash 409, bad meal type 400, bad date 400, update (PUT), week grid, delete | PASS |
| 22 | `test_meal_plan_unknown_recipe` | Plan a missing recipe → 404 | PASS |
| 23 | `test_shopping_list_generation_combines_ingredients` | Two Masala Dosa meals → Onion "2 medium", Potato "6 medium" | PASS |
| 24 | `test_shopping_list_without_meals` | Generate with no meal plan → 400 with a helpful message | PASS |
| 25 | `test_shopping_item_toggle_and_delete` | Mark purchased → purchased = 1, remaining = 0; delete → 404 afterwards | PASS |
| 26 | `test_dashboard` | Counts (recipes / favorites / planned meals) are correct | PASS |
| 27 | `test_user_data_is_isolated` | User 2 sees 0 favourites, 0 plans, 0 items and cannot delete User 1's plan | PASS |
| 28 | `test_shopping_keeps_different_units_separate` | 2 tbsp oil + 500 ml oil stay two rows | PASS |
| 29 | `test_clear_shopping_list` | `DELETE /api/shopping-list` removes all items and reports the count | PASS |
| 30 | `test_clear_shopping_list_does_not_touch_other_users` | Clearing as user 2 leaves user 1's list intact | PASS |
| 31 | `test_dashboard_today_and_week_overview` | `today_meals` and the 7-cell `week_overview` reflect a planned Dinner | PASS |
| 32 | `test_root_answers_with_api_info_or_the_built_react_app` | `/` returns the built React page (or the API info JSON) | PASS |
| 33 | `test_health_endpoint` | `/api/health` → `{"status": "ok"}` | PASS |
| 34 | `test_unknown_api_path_returns_json_404` | Unknown `/api/...` path → JSON 404 | PASS |
| 35 | `test_wrong_method_returns_json_405` | `DELETE /api/recipes` → JSON 405 | PASS |
| 36 | `test_static_recipe_image_is_served` | `/static/images/masala-dosa.svg` → 200 | PASS |
| 37 | `test_similar_recipes` | Returns up to 4 similar recipes (not itself) with `shared_ingredients` | PASS |
| 38 | `test_similar_recipes_unknown` | Unknown recipe → 404 | PASS |
| 39 | `test_pantry_match` | "onion, tomato, rice" → matches sorted by %, `Dal Tadka` found | PASS |
| 40 | `test_pantry_match_validation` | Empty pantry list → 400 | PASS |
| 41 | `test_smart_plan_fills_week` | One call fills all 28 slots; breakfast slots get breakfast recipes | PASS |
| 42 | `test_smart_plan_keeps_existing_meals` | 1 existing meal kept, 27 filled; the existing recipe is not replaced | PASS |
| 43 | `test_smart_plan_respects_diet_and_time` | Vegetarian + ≤30 min: every planned recipe matches | PASS |
| 44 | `test_smart_plan_requires_login` | 401 without a session | PASS |
| 45 | `test_nutrition_week` | 7 days of calories/protein from a smart plan; averages and totals present | PASS |
| 46 | `test_add_recipe_ingredients_to_shopping_list` | Adds a recipe's ingredients once, second call adds 0 | PASS |
| 47 | `test_add_only_missing_ingredients` | `{"only": ["Salt"]}` adds exactly that one item | PASS |
| 48 | `assistantGreeting` | "hello" → intent greeting, friendly reply + suggestions | PASS |
| 49 | `assistantPantryMatcher` | "I have onion, tomato, rice" → pantry intent, 3 recipe cards with match %, Smart Kitchen link | PASS |
| 50 | `assistantRecipeSearch` | "paneer" → recipe_search intent with recipes | PASS |
| 51 | `assistantQuickBreakfast` | "quick breakfast under 20 minutes" → only Breakfast recipes ≤ 20 min | PASS |
| 52 | `assistantNutritionNeedsLogin` | personal question without a session → "please log in" reply | PASS |
| 53 | `assistantNutritionWhenLoggedIn` | after auto-plan, "how many calories this week?" → answer with kcal | PASS |
| 54 | `assistantShoppingList` | "what do I need to buy?" → lists the remaining items | PASS |
| 55 | `assistantMealPlanForToday` | "what's for dinner today?" → the planned recipe | PASS |
| 56 | `assistantRejectsEmptyMessage` | blank message → 400 | PASS |

Each test starts from a clean, freshly seeded database, so the tests do not depend on each other.

---

## 2. Browser testing (real server + headless Chrome)

The Spring Boot API ran on `127.0.0.1:8090` serving the built React app (`npm run build`). All pages were
driven at 1280×950 and 390×844 (mobile). **Console errors: none.**

| Step | Action | Expected | Observed |
|------|--------|----------|----------|
| 1 | Open `/` | Hero, 6 category tiles, 6 featured cards from the API | ✅ |
| 2 | Register a new user | Redirect to `/dashboard` | ✅ |
| 3 | Open `/recipes` | "Showing 12 of 28 recipes" | ✅ |
| 4 | Cuisine type = Indian, Difficulty = Easy | 12 recipes; cuisine list narrowed | ✅ |
| 5 | Clear filters | Back to 28 | ✅ |
| 6 | Open a recipe | Details + 5 fact boxes | ✅ |
| 7 | Add to favorites / Add to meal plan (dialog) | Button changes, toast, dialog closes | ✅ |
| 8 | Favorites page | 1 saved recipe | ✅ |
| 9 | Meal planner | 7 day cards × 4 slots, today highlighted | ✅ |
| 10 | Add a meal from the picker dialog | Slot fills | ✅ |
| 11 | Shopping list → Generate | 10 combined items, "To buy 9 / Purchased 1" after ticking | ✅ |
| 12 | Clear list | Confirm → empty state | ✅ |
| 13 | Dashboard | 28 recipes · 1 favourite · 2 planned meals · 0 to buy; today's meals; week strip | ✅ |
| 14 | Logout → open `/dashboard` | Redirected to `/login` | ✅ |
| 15 | Mobile 390 px | Hamburger menu, single column, tiles wrap | ✅ |
| 16 | **Smart Kitchen** `/smart`: type "onion, tomato, rice" | 21 matching recipes, best "30% match", sorted | ✅ |
| 17 | **Add missing** on a match | Toast "Added 6 ingredient(s) from 'Egg Bhurji' …" | ✅ |
| 18 | **Meal Planner → Auto-plan week → Vegetarian + 45 min** | 26 slots filled, 2 existing meals kept; toast explains both | ✅ |
| 19 | Calories per day in the planner | 1690, 1300, 1010, 1320, 1330, 1270, 1150 kcal | ✅ |
| 20 | Recipe page | "You may also like" shows 4 similar recipes | ✅ |
| 21 | Dashboard nutrition | 7 bars with kcal per day, average line | ✅ |
| 22 | **AI assistant** (chat button bottom-right) | Welcome message + 3 suggestion chips | ✅ |
| 23 | Type "I have onion, tomato, rice" | "I found 21 recipe(s) … best match: Rajma Chawal (30%)" + 3 recipe cards in the chat | ✅ |
| 24 | Click a suggestion chip | New answer appears (pantry match for paneer) | ✅ |
| 25 | Logged in, add "Basmati rice" then ask "what do I need to buy?" | "You still need 1 item(s): Basmati rice (2 kg)" | ✅ |
| 26 | Mobile 390 px | Chat panel fits the screen, send button visible | ✅ |

---

## 3. Persistence check

1. Register, add a favourite, plan a meal and generate the shopping list.
2. Stop the Spring Boot server (Ctrl + C) and start it again (and restart MySQL if you like).
3. Log in again.

Everything is still there because it is stored in the MySQL database `mealmate`. On startup
`db.create_all()` keeps existing tables and `seed_recipes()` only inserts when the recipes table is
empty — recipes are never duplicated.

---

## 4. Database checks (MySQL)

| Check | How | Result |
|-------|-----|--------|
| Five tables exist | `SHOW TABLES;` → users, recipes, favorites, meal_plans, shopping_list | ✅ (created by `db.create_all()`) |
| Primary keys | `SHOW CREATE TABLE users;` → `id int NOT NULL AUTO_INCREMENT PRIMARY KEY` | ✅ |
| Foreign keys | `favorites.user_id → users.id`, `favorites.recipe_id → recipes.id`, same on `meal_plans` and `shopping_list` | ✅ |
| Unique rules | `uq_favorite_user_recipe`, `uq_mealplan_slot`, `users.email` | ✅ |
| Password hashed | `SELECT password_hash FROM users;` → `scrypt:32768:8:1$…` | ✅ |
| 28 recipes seeded once | `SELECT COUNT(*) FROM recipes;` → 28 after several restarts | ✅ |
| User isolation | Test 27 + test 30 | ✅ |

---

## 5. Known limitations (honest notes for the viva)

- Recipe images are local SVG illustrations, so the app works offline for images.
- One recipe per meal slot per day is enforced by a unique constraint.
- The shopping list combines quantities only when the unit is the same.
- Nutrition values come from the seed data (per serving) and are summed per day; there is no
  per-user daily calorie goal yet.
- The auto-planner is a deterministic scoring algorithm (rating + slot match + variety), not
  machine learning.
- `SECRET_KEY` has a development default — set your own in `.env` before deploying.
