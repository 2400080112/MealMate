# MealMate – Recipe Discovery and Meal Planning Application

A full-stack web application built with **Python (Flask) + SQLite (SQLAlchemy) + HTML/CSS/JavaScript (Bootstrap 5)**.
Users discover recipes, search and filter them, read full recipe details, save favourites, build a
7-day meal plan (breakfast / lunch / dinner / snacks) and generate a combined grocery shopping list
from that plan.

> Run it in one line: `python app.py` → open **http://127.0.0.1:5000**

---

## 1. Project overview

MealMate is a single place where a home cook can answer three questions: *what should I cook?*,
*what will I cook this week?*, and *what do I need to buy?*.

- 28 sample recipes across South Indian, North Indian and international cuisines.
- Every user has a private account with their own favourites, meal plan and shopping list.
- The shopping list is generated automatically from the planned recipes, adding up the same
  ingredient when the units match.
- All data lives in one SQLite file, so nothing is lost when the server restarts.

---

## 2. Problem statement

People waste time every day deciding what to cook and then writing grocery lists by hand.
Recipes are scattered across websites, apps and notebooks, weekly planning is done on paper, and
the same ingredient gets bought twice because nobody remembers what was already planned.
There is no simple tool that connects **recipe discovery → weekly planning → grocery list** for
one user in one place.

---

## 3. Objectives

1. Build a searchable recipe catalogue stored in a real database (not static HTML).
2. Let a user register, log in and keep their own favourites, meal plans and shopping list.
3. Provide search and multi-filter discovery (diet, meal type, cuisine, difficulty, time).
4. Show complete recipe details: ingredients, quantities, steps, nutrition, timings.
5. Provide a 7-day × 4-meal weekly planner with add / edit / delete.
6. Generate a combined grocery list from the meal plan and track purchased items.
7. Give a dashboard summarising the user's activity.
8. Keep the code simple enough for a student to explain and extend, with automated tests.

---

## 4. Technology stack

| Layer | Technology |
|-------|------------|
| Frontend | HTML5, CSS3, JavaScript (Fetch API), Bootstrap 5.3, Bootstrap Icons |
| Backend | Python 3, Flask 3.0, Flask Blueprints (REST API) |
| Database | SQLite + SQLAlchemy ORM (Flask-SQLAlchemy) |
| Security | Werkzeug password hashing, Flask session cookies, `login_required` decorator |
| Testing | Python `unittest` (33 automated tests) |
| Tooling | VS Code, Python virtual environment |

---

## 5. System architecture

Diagram: **`docs/architecture.svg`**

```
        USER
         │  opens the site · clicks · types
         ▼
  FRONTEND – BROWSER      HTML5 templates (Jinja2) · CSS3 + Bootstrap 5 · JavaScript + Fetch API
         │  HTTP request (GET/POST/PUT/DELETE) → JSON response + session cookie
         ▼
  FLASK BACKEND           app.py · page routes → templates · REST API blueprints (routes/)
         │  SQLAlchemy ORM (db.session · relationships · constraints)
         ▼
  SQLITE DATABASE         instance/mealmate.db
                          users · recipes · favorites · meal_plans · shopping_list
```

### How data flows

1. The browser loads a page (for example `/recipes`). Flask renders the Jinja template, which
   contains **no recipe data** — only the layout and a `<script>` tag.
2. The page's JavaScript calls the REST API with `fetch()` (for example `GET /api/recipes?q=paneer`),
   handled by the shared helper `MM.api()` in `static/js/main.js`.
3. Flask matches the URL to a blueprint function in `routes/`. The `login_required` decorator
   first checks the session cookie and loads the current user.
4. The route builds a SQLAlchemy query (`Recipe.query.filter(...)`). SQLAlchemy turns it into SQL,
   SQLite runs it, and the rows come back as Python objects.
5. Each model has a `to_dict()` method that converts the object to JSON-safe dictionaries
   (JSON columns are parsed by `ingredients_list()`, `instructions_list()`, `nutrition_dict()`).
6. `jsonify()` sends the JSON back to the browser with an HTTP status code (200, 201, 400, 401, …).
7. The JavaScript receives the JSON and builds the HTML — recipe cards, planner slots, shopping
   items — so the page updates without a reload.
8. On a write action (favourite, meal plan, shopping item) the same flow runs with POST / PUT /
   DELETE and the response is shown as a toast message.

---

## 6. Folder structure

```
MealMate/
├── app.py                  # Creates the Flask app, registers blueprints, page routes, error handlers
├── config.py               # Secret key, database URI, session settings
├── extensions.py           # SQLAlchemy object (avoids circular imports)
├── seed_data.py            # 28 sample recipes + seed_recipes()
├── requirements.txt
├── README.md
│
├── models/
│   ├── __init__.py
│   ├── user.py             # Users table + password hashing
│   ├── recipe.py           # Recipes table + JSON helpers
│   ├── favorite.py         # Favorites table (unique per user + recipe)
│   ├── meal_plan.py        # MealPlans table (unique per user + date + meal type)
│   └── shopping_list.py    # ShoppingList table
│
├── routes/
│   ├── __init__.py
│   ├── helpers.py          # login_required decorator, current_user(), json_body()
│   ├── auth.py             # /api/register, /api/login, /api/logout, /api/me
│   ├── recipes.py          # /api/recipes, /api/recipes/<id>, /api/recipes/search, /api/recipes/meta
│   ├── favorites.py        # /api/favorites
│   ├── planner.py          # /api/meal-plans (+ /week)
│   ├── shopping.py         # /api/shopping-list
│   └── dashboard.py        # /api/dashboard
│
├── templates/
│   ├── base.html           # Navbar + footer shared by every page
│   ├── index.html          # Homepage
│   ├── login.html
│   ├── register.html
│   ├── dashboard.html
│   ├── recipes.html
│   ├── recipe_details.html
│   ├── favorites.html
│   ├── meal_planner.html
│   └── shopping_list.html
│
├── static/
│   ├── css/style.css
│   ├── js/
│   │   ├── main.js         # api(), toast(), recipe card, favorites toggle
│   │   ├── recipes.js      # Discovery page + recipe details page
│   │   ├── favorites.js
│   │   ├── planner.js
│   │   ├── shopping.js
│   │   └── dashboard.js
│   └── images/             # 28 recipe illustrations + fallback.svg
│
├── instance/               # SQLite database file is created here automatically
├── tests/test_api.py       # 33 automated API tests
└── docs/
    ├── API_DOCUMENTATION.md
    ├── TESTING_REPORT.md
    ├── VIVA_GUIDE.md
    ├── PRESENTATION.md
    ├── DEMO_CHECKLIST.md
    ├── architecture.svg
    └── screenshots/
```

---

## 7. Database schema

| Table | Columns | Notes |
|-------|---------|-------|
| **users** | id (PK), username, email (UNIQUE), password_hash, created_at | password_hash stores a Werkzeug hash, never the plain password |
| **recipes** | id (PK), title, description, image_url, cuisine, category, diet, preparation_time, cooking_time, difficulty, servings, rating, ingredients (JSON), instructions (JSON), nutritional_information (JSON), created_at | category = Breakfast / Lunch / Dinner / Snacks; diet = Vegetarian / Non-Vegetarian |
| **favorites** | id (PK), user_id (FK → users.id), recipe_id (FK → recipes.id), created_at | UNIQUE(user_id, recipe_id) → no duplicate favourites |
| **meal_plans** | id (PK), user_id (FK → users.id), recipe_id (FK → recipes.id), meal_date (DATE), meal_type | UNIQUE(user_id, meal_date, meal_type) → one recipe per slot |
| **shopping_list** | id (PK), user_id (FK → users.id), ingredient_name, quantity, is_purchased, created_at | generated from the planned recipes |

**Relationships:** `User` 1 → many `Favorite`, `MealPlan`, `ShoppingList` (cascade delete);
`Recipe` 1 → many `Favorite`, `MealPlan`. Every user-owned row stores `user_id`, so each user only
ever sees their own data.

**JSON columns:** `ingredients` = `[{"name": "Onion", "amount": 1, "unit": "medium"}, …]`,
`instructions` = `["step 1", "step 2", …]`,
`nutritional_information` = `{"calories": "320 kcal", "protein": "8 g", …}`.

**Persistence:** all tables are created by `db.create_all()` on startup; `seed_recipes()` inserts
the 28 recipes only when the table is empty, so restarting never duplicates or deletes data.

---

## 8. Main modules

| Module | What it does | Where |
|--------|--------------|-------|
| Authentication | Register, login, logout, hashed passwords, sessions, duplicate email check, validation | `routes/auth.py`, `models/user.py`, `login.html`, `register.html` |
| Recipe discovery | 28 recipes, search by name / ingredient / cuisine, filters (diet, meal, cuisine type, cuisine, difficulty, time), sorting, pagination | `routes/recipes.py`, `recipes.html`, `recipes.js` |
| Recipe details | Image, description, prep / cook / total time, servings, difficulty, ingredients, steps, nutrition, favourite + meal-plan buttons | `recipe_details.html`, `recipes.js` |
| Favorites | Add / remove, no duplicates, persisted per user | `routes/favorites.py`, `favorites.html`, `favorites.js` |
| Weekly meal planner | 7 days × 4 slots, add / edit / remove, week navigation, recipe picker | `routes/planner.py`, `meal_planner.html`, `planner.js` |
| Shopping list | Generate from meal plan, combine same ingredient + same unit, tick / untick, add, remove, clear | `routes/shopping.py`, `shopping_list.html`, `shopping.js` |
| Dashboard | Recipe / favourite / planned counts, today's meals, this week at a glance, upcoming meals, shopping progress, quick navigation | `routes/dashboard.py`, `dashboard.html`, `dashboard.js` |
| Homepage | Hero with search, Explore Recipes + Plan Your Meals buttons, 6 category tiles, top rated recipes, how it works, footer | `index.html` |

---

## 9. API endpoints

Full details with request/response examples: **`docs/API_DOCUMENTATION.md`**.

| Method | Endpoint | Login? | Purpose |
|--------|----------|--------|---------|
| POST | `/api/register` | no | Create account |
| POST | `/api/login` | no | Log in |
| POST | `/api/logout` | no | Log out |
| GET | `/api/me` | yes | Current user |
| GET | `/api/recipes` | no | List + filter + paginate recipes |
| GET | `/api/recipes/search?q=` | no | Search recipes |
| GET | `/api/recipes/<id>` | no | Recipe details |
| GET | `/api/recipes/meta` | no | Filter options |
| GET | `/api/favorites` | yes | List favourites |
| POST | `/api/favorites/<recipe_id>` | yes | Add favourite |
| DELETE | `/api/favorites/<recipe_id>` | yes | Remove favourite |
| GET | `/api/meal-plans` | yes | List meal plans |
| GET | `/api/meal-plans/week?start=` | yes | 7-day grid |
| POST | `/api/meal-plans` | yes | Add a meal |
| PUT | `/api/meal-plans/<id>` | yes | Edit a meal |
| DELETE | `/api/meal-plans/<id>` | yes | Remove a meal |
| GET | `/api/shopping-list` | yes | Shopping list + counts |
| POST | `/api/shopping-list` | yes | Generate from meal plan (or add one item) |
| PUT | `/api/shopping-list/<id>` | yes | Mark purchased / edit |
| DELETE | `/api/shopping-list/<id>` | yes | Remove one item |
| DELETE | `/api/shopping-list` | yes | Clear the whole list |
| GET | `/api/dashboard` | yes | Dashboard summary |

**Status codes:** 200 OK · 201 Created · 400 Bad Request · 401 Not logged in · 404 Not found ·
409 Conflict (duplicate) · 500 Server error.

---

## 10. Installation instructions (Windows)

Open the **MealMate** folder in VS Code, then open the terminal (`Ctrl + ~`).

### PowerShell

```powershell
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
python app.py
```

If PowerShell blocks the activate script, run this once and try again:

```powershell
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
```

### Command Prompt (cmd)

```bat
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
python app.py
```

---

## 11. How to run the application

```powershell
python app.py
```

Open **http://127.0.0.1:5000** in the browser.

On the first start Flask automatically:
1. creates `instance/mealmate.db`,
2. creates the five tables,
3. inserts the 28 sample recipes.

To start from a clean database, stop the server, delete `instance/mealmate.db` and run
`python app.py` again.

---

## 12. Testing instructions

```powershell
python -m unittest discover -s tests -v
```

All **33 tests** should pass (`OK`). The tests use a temporary SQLite file, so they never touch
your real database. See **`docs/TESTING_REPORT.md`** for the full test table and the manual
browser checks.

---

## 13. Future enhancements

- User-submitted recipes with an admin approval screen.
- Recipe ratings and reviews from real users (the `rating` column is ready).
- A servings multiplier that scales the shopping list for 2× or 4× portions.
- Ingredient unit conversion (1 cup = 240 ml) so more quantities can be combined.
- Password reset by email and "remember me".
- Export the shopping list as PDF or share it on WhatsApp.
- Meal plan templates ("copy last week").
- Deploy on Render / PythonAnywhere with PostgreSQL (only the connection URL changes).

---

## 14. Documentation index

| File | Contents |
|------|----------|
| `docs/API_DOCUMENTATION.md` | Every endpoint with request/response examples and status codes |
| `docs/TESTING_REPORT.md` | 33 automated tests + browser test results |
| `docs/VIVA_GUIDE.md` | Architecture walk-through, likely viva questions and answers |
| `docs/PRESENTATION.md` | Abstract, problem statement, objectives, existing vs proposed system, advantages, limitations, future scope, conclusion |
| `docs/DEMO_CHECKLIST.md` | 15-step demonstration checklist + screenshot list |
| `docs/architecture.svg` | System architecture diagram |
| `docs/screenshots/` | Screenshots of every page |

---

## 15. Troubleshooting

| Problem | Fix |
|---------|-----|
| `'python' is not recognized` | Install Python 3.10+ and tick **Add Python to PATH** during setup |
| `ModuleNotFoundError: No module named 'flask'` | The virtual environment is not active. Run `.\venv\Scripts\Activate.ps1` again, then `pip install -r requirements.txt` |
| Port 5000 already in use | Close the other app, or change the port: `app.run(debug=True, port=5001)` |
| Page loads without styles | Bootstrap and icons come from a CDN — check the internet connection and hard refresh with `Ctrl + F5` |
| Want a fresh database | Stop the server, delete `instance/mealmate.db`, run `python app.py` again |
| `Activate.ps1 cannot be loaded` | Run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once |
