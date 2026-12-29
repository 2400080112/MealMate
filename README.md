# MealMate – Recipe Discovery and Meal Planning Application

A full-stack web application:

- **Backend** – Python **Flask REST API** (blueprints, session auth) + **SQLAlchemy ORM** on **MySQL**
- **Frontend** – **React 18 + Vite** single-page app (React Router, Fetch API, Bootstrap 5)

Users discover recipes, search and filter them, read full recipe details, save favourites, build a
7-day meal plan (breakfast / lunch / dinner / snacks) and generate a combined grocery shopping list
from that plan.

---

## 1. Project overview

MealMate answers three questions in one place: *what should I cook?*, *what will I cook this week?*
and *what do I need to buy?*.

- 28 sample recipes (South Indian, North Indian and international).
- Every user has a private account with their own favourites, meal plan and shopping list.
- The shopping list is generated from the planned recipes, adding up the same ingredient when the
  units match.
- Data lives in a MySQL database (`mealmate`), so nothing is lost when the servers restart.
- **Smart Kitchen:** type what is in your kitchen → recipes ranked by match % → add only the
  missing items to the list; one click auto-plans a balanced week; calories per day on the
  dashboard; "you may also like" on every recipe.

---

## 2. Problem statement

Recipes are scattered across websites, videos and notebooks, weekly planning happens on paper, and
the same ingredient gets bought twice because nobody remembers what was already planned. There is
no simple tool that connects **recipe discovery → weekly planning → grocery list** for one user in
one place.

---

## 3. Objectives

1. Build a searchable recipe catalogue stored in a real database (not static HTML).
2. Let a user register, log in and keep their own favourites, meal plans and shopping list.
3. Provide search and multi-filter discovery (diet, meal type, cuisine type, cuisine, difficulty, time).
4. Show complete recipe details: ingredients, quantities, steps, nutrition, timings.
5. Provide a 7-day × 4-meal weekly planner with add / edit / delete.
6. Generate a combined grocery list from the meal plan and track purchased items.
7. Give a dashboard summarising the user's activity.
8. Keep the code simple enough for a student to explain and extend, with automated tests.

---

## 4. Technology stack

| Layer | Technology |
|-------|------------|
| Frontend | React 18, Vite 5, React Router 6, Fetch API, Bootstrap 5.3, Bootstrap Icons |
| Backend | Python 3, Flask 3.0, Flask Blueprints (REST API) |
| Database | **MySQL** (utf8mb4) + SQLAlchemy ORM, driver PyMySQL |
| Security | Werkzeug password hashing, Flask session cookies, `login_required` decorator |
| Testing | Python `unittest` (47 API tests) + browser walkthrough of the React app |
| Tooling | VS Code, Python virtual environment, Node.js 18+ |

---

## 5. System architecture

Diagram: **`docs/architecture.svg`**

```
        USER
         │  opens http://localhost:5173 (dev) or http://127.0.0.1:5000 (built)
         ▼
  FRONTEND – REACT SPA (Vite)      React Router pages · Bootstrap 5 · Fetch API
         │  HTTP request (GET/POST/PUT/DELETE) → JSON response + session cookie
         ▼
  FLASK REST API                    app.py · blueprints in routes/
         │  SQLAlchemy ORM (db.session · relationships · constraints)
         ▼
  MYSQL DATABASE                    mealmate: users · recipes · favorites · meal_plans · shopping_list
```

### How data flows

1. The browser loads the React app (`index.html` + one JS bundle). React Router shows the page for
   the current URL — there are no server-rendered pages.
2. A page calls the REST API with `fetch()` (for example `GET /api/recipes?q=paneer`) through the
   helper `api()` in `frontend/src/api.js`. The session cookie goes with every request.
3. Flask matches the URL to a blueprint function in `routes/`. The `login_required` decorator
   checks the session cookie and loads the current user first.
4. The route builds a SQLAlchemy query (`Recipe.query.filter(...)`). SQLAlchemy turns it into SQL,
   MySQL runs it and returns rows as Python objects.
5. Each model has a `to_dict()` method that converts the object to JSON (JSON columns are parsed
   by `ingredients_list()`, `instructions_list()`, `nutrition_dict()`).
6. `jsonify()` sends the JSON back with an HTTP status code (200, 201, 400, 401, 404, 409…).
7. React stores the result in state and re-renders only the part of the page that changed.
8. On a write action (favourite, meal plan, shopping item) the same flow runs with POST / PUT /
   DELETE and React shows a toast message.

**Development:** Vite runs on `http://localhost:5173` and proxies `/api` and `/static` to Flask on
port 5000 (`frontend/vite.config.js`), so the browser sees one origin and the cookie works.
**Production:** `npm run build` writes `frontend/dist`, and Flask serves that folder at `/`.

---

## 6. Folder structure

```
MealMate/
├── app.py                  # Flask app factory, blueprint registration, serves frontend/dist
├── config.py               # MySQL connection (from .env) + session settings
├── extensions.py           # SQLAlchemy object (avoids circular imports)
├── seed_data.py            # 28 sample recipes + seed_recipes()
├── requirements.txt
├── .env.example            # copy to .env and fill in your MySQL password
├── README.md
├── scripts/setup_mysql.sql # one-time: CREATE DATABASE mealmate
│
├── models/                 # SQLAlchemy models (tables)
│   ├── user.py  recipe.py  favorite.py  meal_plan.py  shopping_list.py
│
├── routes/                 # REST API blueprints
│   ├── helpers.py          # login_required decorator, current_user()
│   ├── auth.py             # /api/register /api/login /api/logout /api/me /api/session
│   ├── recipes.py          # /api/recipes, /api/recipes/<id>, /api/recipes/search, /api/recipes/meta
│   ├── favorites.py        # /api/favorites
│   ├── planner.py          # /api/meal-plans (+ /week)
│   ├── shopping.py         # /api/shopping-list
│   ├── dashboard.py        # /api/dashboard
│   └── smart.py            # /api/smart-plan, /api/pantry/match, /api/nutrition/week, /api/recipes/<id>/similar
│
├── static/images/          # 28 recipe illustrations + fallback.svg (served at /static/...)
│
├── frontend/               # Vite + React app
│   ├── package.json
│   ├── vite.config.js      # dev proxy /api + /static -> http://127.0.0.1:5000
│   ├── index.html
│   └── src/
│       ├── main.jsx        # React entry (Bootstrap CSS, providers, router)
│       ├── App.jsx         # routes (9 pages) + protected routes
│       ├── api.js          # fetch wrapper, formatTime, date helpers
│       ├── auth.jsx        # AuthProvider / useAuth (current user)
│       ├── toast.jsx       # ToastProvider / useToast
│       ├── styles.css      # the MealMate design system
│       ├── components/     # Navbar, Footer, RecipeCard, Modal, ProtectedRoute, Spinner
│       └── pages/          # Home, Login, Register, Recipes, RecipeDetails,
│                           # Favorites, MealPlanner, ShoppingList, Dashboard, SmartKitchen
│
├── tests/test_api.py       # 36 automated API tests (use a temporary SQLite file)
└── docs/                   # API docs, testing report, viva guide, presentation, screenshots
```

---

## 7. Database schema (MySQL)

| Table | Columns | Notes |
|-------|---------|-------|
| **users** | id (PK), username, email (UNIQUE), password_hash, created_at | password_hash stores a Werkzeug hash, never the plain password |
| **recipes** | id (PK), title, description, image_url, cuisine, category, diet, preparation_time, cooking_time, difficulty, servings, rating, ingredients (TEXT/JSON), instructions (TEXT/JSON), nutritional_information (TEXT/JSON), created_at | category = Breakfast / Lunch / Dinner / Snacks; diet = Vegetarian / Non-Vegetarian |
| **favorites** | id (PK), user_id (FK → users.id), recipe_id (FK → recipes.id), created_at | UNIQUE(user_id, recipe_id) → no duplicate favourites |
| **meal_plans** | id (PK), user_id (FK → users.id), recipe_id (FK → recipes.id), meal_date (DATE), meal_type | UNIQUE(user_id, meal_date, meal_type) → one recipe per slot |
| **shopping_list** | id (PK), user_id (FK → users.id), ingredient_name, quantity, is_purchased, created_at | generated from the planned recipes |

**Relationships:** `User` 1 → many `Favorite`, `MealPlan`, `ShoppingList` (cascade delete);
`Recipe` 1 → many `Favorite`, `MealPlan`. Every user-owned row stores `user_id`, so each user only
sees their own data.

**JSON columns:** `ingredients` = `[{"name": "Onion", "amount": 1, "unit": "medium"}, …]`,
`instructions` = `["step 1", "step 2", …]`,
`nutritional_information` = `{"calories": "320 kcal", "protein": "8 g", …}`.

**Creation:** the five tables are created by `db.create_all()` on the first run and
`seed_recipes()` inserts the 28 recipes only when the table is empty (so restarting never
duplicates data). You only have to create the empty database itself.

---

## 8. Main modules

| Module | What it does | Where |
|--------|--------------|-------|
| Authentication | Register, login, logout, hashed passwords, sessions, duplicate email check, validation | `routes/auth.py`, `models/user.py`, `pages/Login.jsx`, `pages/Register.jsx` |
| Recipe discovery | 28 recipes, search by name / ingredient / cuisine, filters (diet, meal, cuisine type, cuisine, difficulty, time), sorting, pagination | `routes/recipes.py`, `pages/Recipes.jsx` |
| Recipe details | Image, description, prep / cook / total time, servings, difficulty, ingredients, steps, nutrition, favourite + meal-plan buttons | `pages/RecipeDetails.jsx` |
| Favorites | Add / remove, no duplicates, persisted per user | `routes/favorites.py`, `pages/Favorites.jsx` |
| Weekly meal planner | 7 days × 4 slots, add / edit / remove, week navigation, recipe picker dialog | `routes/planner.py`, `pages/MealPlanner.jsx` |
| Shopping list | Generate from meal plan, combine same ingredient + same unit, tick / untick, add, remove, clear | `routes/shopping.py`, `pages/ShoppingList.jsx` |
| Dashboard | Recipe / favourite / planned counts, today's meals, this week at a glance, upcoming meals, shopping progress, quick navigation | `routes/dashboard.py`, `pages/Dashboard.jsx` |
| Homepage | Hero with search, Explore Recipes + Plan Your Meals buttons, 6 category tiles, top rated recipes, how it works | `pages/Home.jsx` |
| **Smart Kitchen** | Pantry matcher ("cook from what you have"), auto-plan a week, weekly nutrition, "you may also like" | `routes/smart.py`, `pages/SmartKitchen.jsx` |

---

## 9. API endpoints

Full details with request/response examples: **`docs/API_DOCUMENTATION.md`**.

| Method | Endpoint | Login? | Purpose |
|--------|----------|--------|---------|
| POST | `/api/register` | no | Create account |
| POST | `/api/login` | no | Log in |
| POST | `/api/logout` | no | Log out |
| GET | `/api/me` | yes | Current user (401 when logged out) |
| GET | `/api/session` | no | Current user or `null` (used by the React app on load) |
| GET | `/api/health` | no | Server + database check |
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
| GET | `/api/recipes/<id>/similar` | no | "You may also like" — similar recipes |
| POST | `/api/pantry/match` | no | Rank recipes by the ingredients you have |
| POST | `/api/smart-plan` | yes | Auto-fill the week (diet + time + no repeats) |
| GET | `/api/nutrition/week` | yes | Calories / protein per day for the week |
| POST | `/api/shopping-list/recipe/<id>` | yes | Add a recipe's ingredients (or only the missing ones) |

**Status codes:** 200 OK · 201 Created · 400 Bad Request · 401 Not logged in · 404 Not found ·
409 Conflict (duplicate) · 500 Server error.

---

## 10. Installation (Windows)

You need **Python 3.10+**, **Node.js 18+** and **MySQL Server** (MySQL 8 or MariaDB).

### Step 1 – Create the database (once)

Open MySQL Workbench / the MySQL command line and run:

```sql
CREATE DATABASE mealmate CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

(or run the file `scripts/setup_mysql.sql`).

### Step 2 – Backend

```powershell
cd MealMate
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
```

Open `.env` and put your MySQL password in `DB_PASSWORD` (and change `DB_USER` if it is not `root`):

```
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_HOST=localhost
DB_PORT=3306
DB_NAME=mealmate
```

Then start the API:

```powershell
python app.py
```

It creates the 5 tables and inserts the 28 recipes on the first run.
Check **http://127.0.0.1:5000/api/health** → `{"status":"ok","database":"mysql+pymysql://root@localhost:3306/mealmate"}`.

### Step 3 – Frontend (second terminal)

```powershell
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173**. Vite proxies `/api` to the Flask server on port 5000.

> If PowerShell blocks the venv script: `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once.

---

## 11. How to run the application

| What | Command | URL |
|------|---------|-----|
| Backend (API) | `python app.py` (venv active) | http://127.0.0.1:5000 |
| Frontend (dev) | `cd frontend` → `npm run dev` | http://localhost:5173 |
| Frontend (production build) | `cd frontend` → `npm run build`, then `python app.py` | http://127.0.0.1:5000 |

The production build puts the React bundle in `frontend/dist`; Flask serves it at `/`, so after
`npm run build` you only need `python app.py`.

---

## 12. Testing

```powershell
python -m unittest discover -s tests -v
```

All **47 tests** should pass (`OK`). They point SQLAlchemy at a temporary SQLite file
(`DATABASE_URL` environment variable), so running the tests never touches your MySQL data — the
same ORM code is exercised.

See **`docs/TESTING_REPORT.md`** for the test table and the browser walkthrough of the React app.

---

## 13. Future enhancements

- User-submitted recipes with an admin approval screen.
- Recipe ratings and reviews from real users (the `rating` column is ready).
- A servings multiplier that scales the shopping list.
- Ingredient unit conversion (1 cup = 240 ml) so more quantities combine.
- Password reset by email and "remember me".
- Export the shopping list as PDF or share it on WhatsApp.
- Meal plan templates ("copy last week").
- Deploy: Flask + MySQL on Render/Railway, React build on the same server.

---

## 14. Documentation index

| File | Contents |
|------|----------|
| `docs/API_DOCUMENTATION.md` | Every endpoint with request/response examples and status codes |
| `docs/TESTING_REPORT.md` | 47 automated tests + browser test results |
| `docs/VIVA_GUIDE.md` | Architecture walk-through, likely viva questions and answers |
| `docs/PRESENTATION.md` | Abstract, problem statement, objectives, existing vs proposed system, advantages, limitations, future scope, conclusion |
| `docs/DEMO_CHECKLIST.md` | 15-step demonstration checklist + screenshot list |
| `docs/architecture.svg` | System architecture diagram |
| `docs/screenshots/` | Screenshots of every page |

---

## 15. Troubleshooting

| Problem | Fix |
|---------|-----|
| `RuntimeError: MealMate could not connect to the database` | MySQL service is stopped, the `mealmate` database does not exist, or the password in `.env` is wrong — the message lists the three checks |
| `ModuleNotFoundError: No module named 'flask'` | The virtual environment is not active — run `.\venv\Scripts\Activate.ps1` again |
| `'python' is not recognized` | Install Python 3.10+ and tick **Add Python to PATH** during setup |
| `npm : command not found` | Install Node.js 18+ from nodejs.org and reopen the terminal |
| Port 5000 already in use | Close the other app or change the port in `app.py` (`app.run(debug=True, port=5001)`) and in `frontend/vite.config.js` (proxy target) |
| Frontend shows "Network Error" / 404 on `/api` | The Flask server is not running, or it is on a different port than the Vite proxy target |
| `Activate.ps1 cannot be loaded` | Run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once |
| Want to reset the data | Drop and recreate the database (`DROP DATABASE mealmate;` then the `CREATE` above) and run `python app.py` again |
