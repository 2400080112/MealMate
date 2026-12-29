# MealMate – Viva / Presentation Guide

Short, confident answers for the most likely questions. Read this once before the demo.

---

## 1. Project in one minute

> "MealMate is a full-stack recipe discovery and meal planning web app. The backend is a Java
> Spring Boot REST API with Spring Data JPA on MySQL; the frontend is a React (Vite) single-page
> app. A user registers, browses and filters 28 recipes, saves favourites,
> plans meals for all seven days across breakfast, lunch, dinner and snacks, and then generates a
> combined grocery shopping list from that plan. Every user has their own data because every
> table is linked to the logged-in user's id."

---

## 2. Architecture (say it in this order)

1. **Browser** – a React 18 SPA (Vite) renders the pages; its components call the JSON endpoints with the Fetch API.
2. **Spring Boot** – `MealMateApplication` starts the app; `@RestController` classes in `web/`
   (Auth, Recipe, Favorite, MealPlan, Shopping, Dashboard, Smart) expose the REST API, and
   `service/` classes hold the business logic.
3. **Entities + repositories** – JPA entities in `model/` map to five tables; Spring Data
   interfaces in `repo/` give CRUD + query methods.
4. **MySQL** – database `mealmate`; Hibernate (`ddl-auto=update`) creates the tables at startup.
5. **Seed data** – `DataSeeder` inserts 28 recipes from `seed/resources/recipes.json` only when the table is empty.

Diagram: `docs/architecture.svg`.

---

## 3. Likely questions and answers

**Q: How is authentication done?**
HttpSession. On login the user id (and username) is stored in the server-side session, which the
cookie. `login_required` (in `routes/helpers.py`) checks `session.get("user_id")`, loads the user
and returns `401` JSON for APIs if the user is missing. Passwords are hashed with
`werkzeug.security.generate_password_hash` – the plain password is never stored.

**Q: How do you stop duplicate accounts / favourites / meal slots?**
- Duplicate email: `User.email` is `unique=True` and the route checks with `filter_by(email=...)` first → 409.
- Duplicate favourite: `UniqueConstraint("user_id", "recipe_id")` + an explicit check → 409.
- Duplicate meal slot: `UniqueConstraint("user_id", "meal_date", "meal_type")` + check → 409 with a helpful message.

**Q: How do you keep one user's data private?**
Every protected query filters by `user_id` taken from the session, e.g.
`Favorite.query.filter_by(user_id=user.id)`. For single rows the query is
`filter_by(id=plan_id, user_id=user.id)`, so another user's id returns 404 – this is tested in
`test_user_data_is_isolated`.

**Q: How does search work?**
`GET /api/recipes?q=paneer` adds an `OR` filter with `ilike` on `title`, `description`,
`cuisine` and the `ingredients` JSON text, so searching an ingredient like "toor dal" also works.
Filters (`diet`, `category`, `cuisine_group`, `cuisine`, `difficulty`, `max_time`) are added as extra `AND` filters, and results
are paginated with `offset`/`limit`.

**Q: How is the shopping list generated and how are duplicates combined?**
`POST /api/shopping-list` reads every meal plan of the user, loops through each recipe's
ingredient list and sums amounts by `(ingredient name, unit)` in a dictionary. So two Masala Dosa
meals give "Onion – 2 medium". Already purchased items keep their tick, and items no longer
needed are removed.

**Q: Where are ingredients, instructions and nutrition stored?**
As JSON text in the `recipes` table (`ingredients`, `instructions`, `nutritional_information`).
The `Recipe` model has `ingredients_list()`, `instructions_list()` and `nutrition_dict()` helpers
that `json.loads()` them before sending to the frontend.

**Q: How does the frontend talk to the backend?**
A single helper `MM.api(url, options)` in `static/js/main.js` wraps `fetch()`, sends JSON and
throws a readable error for non-2xx responses. Each page has its own script: `recipes.js`
(discovery + details), `favorites.js`, `planner.js`, `shopping.js`, `dashboard.js`.

**Q: What happens if the server restarts?**
Nothing is lost – the data is in the MySQL database `mealmate`. Seeding checks
`Recipe.query.count() > 0` so recipes are never duplicated.

**Q: Why MySQL?**
It is a proper relational database server (the one used in the college lab), so the project matches
real-world deployments. JPA/Hibernate keeps the code database-independent: only the JDBC URL in
`application.properties` changes if you move to PostgreSQL.

**Q: What validation and error handling do you have?**
- Registration: username ≥ 3 chars, email regex, password ≥ 6 chars → 400 with per-field errors.
- Meal plan: date must be `YYYY-MM-DD`, meal type must be Breakfast/Lunch/Dinner/Snacks → 400.
- Ownership: 404 for other users' rows; 401 for missing login; 409 for conflicts; 404 for unknown recipe.
- `ApiExceptionHandler` (`@RestControllerAdvice`) turns every error into JSON for 400, 401, 404, 405 and 500.

**Q: What is the most innovative part of your project?**
The "Smart Kitchen" features: a pantry matcher that ranks recipes by ingredient overlap
(`POST /api/pantry/match`), an auto-planner that fills the whole week with diet/time constraints
and no repeats (`POST /api/smart-plan`), weekly nutrition sums parsed from each recipe
(`GET /api/nutrition/week`) and a "you may also like" similarity score
(`GET /api/recipes/{id}/similar`). All of them are plain Java algorithms on the project's own
data — no external AI service needed.

**Q: How does the auto-planner work?**
For each day and meal slot it scores every recipe: rating, +3 if the recipe's category matches the
slot, +1.5 for Lunch/Dinner flexibility, −2.5 for every time the recipe is already used that week
and −0.5 if the same cuisine is already on that day. The highest score wins; existing meals are
kept unless the user ticks "replace".

**Q: How does the AI assistant work?**
It is an agent loop in `AssistantService`: (1) understand the message with keyword rules to pick an
intent (pantry, recipe search, plan, nutrition, shopping, favourites, FAQ), (2) call the matching
tool — for example the pantry matcher or the nutrition service — using the logged-in user from the
session, (3) build an answer with a text reply, recipe cards, page links and follow-up
suggestions. `POST /api/assistant/chat` returns that JSON and the React widget
(`AssistantWidget.jsx`) renders it as a chat. No external AI service is called, so it works
offline; the same interface could be backed by an LLM later.

**Q: What was the hardest part?**
Keeping the meal planner in sync: one slot can only hold one recipe, so the planner page has to
distinguish "add" (POST) from "change" (PUT), and the backend has to reject a slot clash.
The unique constraint makes the rule live in the database, not just in the UI.

**Q: What would you add next?**
Recipe ratings by users, a "servings multiplier" that scales the shopping list, an admin panel to
add recipes, password reset by email, and a PostgreSQL deployment.

---

## 4. Demo script (5–7 minutes)

1. **Home page** – show hero search, category tiles, top rated recipes.
2. **Register** a new user → lands on the dashboard (all counts are 0).
3. **Recipes** – search "paneer", filter Vegetarian + Dinner, sort by time.
4. Open **Paneer Butter Masala** – show ingredients, steps, nutrition.
5. **Add to favorites**, then **Add to meal plan** (today, Dinner).
6. **Favorites page** – the saved recipe is there.
7. **Meal planner** – add two more meals with the picker; show week navigation and edit/remove.
8. **Shopping list** – press "Generate from meal plan", show combined ingredients, tick one item.
9. **Dashboard** – counts updated, upcoming meals, shopping summary.
10. **Logout** and try `/dashboard` – redirected to login (protection works).
11. Run `mvn test` – 56 tests pass.
