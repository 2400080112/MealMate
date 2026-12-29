# MealMate – Recipe Discovery and Meal Planning Application

A full-stack web application built in **Java**:

- **Backend** – **Spring Boot 3 (Java 17)** REST API · Spring Data JPA (Hibernate) · **MySQL** · session login with BCrypt
- **Frontend** – **React 18 + Vite** single-page app (React Router, Fetch API, Bootstrap 5)

Users discover recipes, search and filter them, read full recipe details, save favourites, build a
7-day meal plan (breakfast / lunch / dinner / snacks) and generate a combined grocery shopping list
from that plan.

> **Live demo:** https://mealmate-production-f9406689.up.railway.app  (Railway · Spring Boot + MySQL + React)

> Backend: `mvn spring-boot:run` → http://127.0.0.1:8080
> Frontend: `cd frontend && npm run dev` → http://localhost:5173

---

## 1. Project overview

MealMate answers three questions in one place: *what should I cook?*, *what will I cook this week?*
and *what do I need to buy?*.

- 28 sample recipes (South Indian, North Indian and international).
- Every user has a private account with their own favourites, meal plan and shopping list.
- The shopping list is generated from the planned recipes, adding up the same ingredient when the
  units match.
- **Smart Kitchen**: cook from what you have, auto-plan your week, weekly nutrition, similar recipes.
- **AI assistant**: a chat widget on every page that answers questions using the app's own data
  (recipes, meal plan, nutrition, shopping list, favourites) and suggests recipes.
- Data lives in a MySQL database (`mealmate`), so nothing is lost when the servers restart.

---

### The AI assistant (agent)

A chat button (bottom-right, "Ask AI") is available on every page. The agent works in three steps:

1. **Understand** – keyword rules pick the intent: greeting, pantry ("I have onion, tomato"),
   recipe search ("paneer", "quick breakfast under 20 minutes"), meal plan ("what's for dinner
   today?"), nutrition ("how many calories this week?"), shopping ("what do I need to buy?"),
   favourites ("my favourites") or FAQ ("how do I save a recipe?").
2. **Act** – it calls the matching service (RecipeService search, SmartService pantry matcher /
   nutrition, DashboardService, ShoppingService, FavoriteRepository) with the logged-in user from
   the session. Personal questions ask you to log in first.
3. **Answer** – a plain-language reply plus clickable recipe cards, page links and follow-up
   suggestions.

It runs fully on the project's own data — no API key, no internet call, so it also works offline
in a lab demo.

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
| Language | **Java 17** |
| Backend framework | **Spring Boot 3.3** (spring-boot-starter-web) |
| Persistence | **Spring Data JPA / Hibernate 6**, MySQL 8 (connector-j) |
| Security | BCrypt password hashing (`spring-security-crypto`), `HttpSession` login, session cookie |
| Build tool | **Maven 3.9** (`pom.xml`) |
| Frontend | React 18, Vite 5, React Router 6, Fetch API, Bootstrap 5.3, Bootstrap Icons |
| Testing | JUnit 5 + MockMvc + H2 in-memory database (56 tests) |
| Tools | IntelliJ IDEA / VS Code, Node.js 18+, MySQL Workbench |

---

## 5. System architecture

Diagram: **`docs/architecture.svg`**

```
        USER
         │  opens http://localhost:5173 (dev) or http://127.0.0.1:8080 (built)
         ▼
  FRONTEND – REACT SPA (Vite)      React Router pages · Bootstrap 5 · Fetch API
         │  HTTP request (GET/POST/PUT/DELETE) → JSON response + JSESSIONID cookie
         ▼
  SPRING BOOT REST API             MealMateApplication · @RestController classes (web/)
         │  Spring Data JPA / Hibernate (repositories + entities in model/, repo/)
         ▼
  MYSQL DATABASE                   mealmate: users · recipes · favorites · meal_plans · shopping_list
```

### How data flows

1. The browser loads the React app. React Router shows the page for the current URL.
2. A page calls the REST API with `fetch()` (for example `GET /api/recipes?q=paneer`) through the
   helper `api()` in `frontend/src/api.js`. The `JSESSIONID` cookie goes with every request.
3. Spring MVC matches the URL to a `@RestController` method in `com.mealmate.web`. Protected
   methods call `auth.require(session)` — the Java version of the Flask `login_required` decorator —
   which reads the user id from the `HttpSession` and throws a 401 when nobody is logged in.
4. The controller asks a service (`RecipeService`, `ShoppingService`, `SmartService` …) which uses a
   Spring Data repository. Hibernate turns it into SQL, MySQL runs it and returns entities.
5. `Mapper.recipe(recipe, full, isFavourite)` converts the entity into the JSON shape the React app
   expects (JSON columns are parsed with Jackson).
6. `@RestController` returns the map; Jackson writes it as JSON with the right HTTP status.
7. React stores the result in state and re-renders only the changed part of the page.
8. Errors are turned into JSON by `ApiExceptionHandler` (`{"error": "..."}`, 400 / 401 / 404 / 409).

**Development:** Vite runs on port 5173 and proxies `/api` and `/images` to Spring Boot on 8080
(`frontend/vite.config.js`), so the browser sees one origin and the session cookie works.
**Production:** `npm run build` writes `frontend/dist`; `SpaController` returns its `index.html` for
every page URL and `WebConfig` serves the static files.

---

## 6. Folder structure

```
MealMate/
├── pom.xml                       # Maven build (Spring Boot parent, dependencies)
├── README.md
├── LICENSE
├── scripts/setup_mysql.sql       # one-time: CREATE DATABASE mealmate
│
├── src/main/java/com/mealmate/
│   ├── MealMateApplication.java  # @SpringBootApplication - main()
│   ├── model/                    # JPA entities = the 5 tables
│   │   ├── User.java  Recipe.java  Favorite.java  MealPlan.java  ShoppingItem.java
│   ├── repo/                     # Spring Data repositories (interfaces)
│   │   ├── UserRepository.java  RecipeRepository.java  FavoriteRepository.java
│   │   ├── MealPlanRepository.java  ShoppingItemRepository.java
│   ├── service/                  # business logic
│   │   ├── RecipeService.java      # search + filters + pagination (JPA Specification)
│   │   ├── PlannerService.java     # 7-day grid
│   │   ├── ShoppingService.java    # generate list, combine ingredients
│   │   ├── SmartService.java       # similar, pantry matcher, auto-plan, nutrition
│   │   ├── AssistantService.java   # the AI agent: intent -> tool -> answer
│   │   ├── DashboardService.java
│   │   ├── Mapper.java  Json.java  # entity -> JSON helpers
│   ├── web/                      # REST controllers
│   │   ├── AuthController.java       /api/register /api/login /api/logout /api/me /api/session
│   │   ├── RecipeController.java     /api/recipes ...
│   │   ├── FavoriteController.java   /api/favorites ...
│   │   ├── MealPlanController.java   /api/meal-plans ...
│   │   ├── ShoppingController.java   /api/shopping-list ...
│   │   ├── DashboardController.java  /api/dashboard
│   │   ├── SmartController.java      /api/smart-plan /api/pantry/match /api/nutrition/week ...
│   │   ├── AssistantController.java  /api/assistant/chat
│   │   ├── HealthController.java     /api/health
│   │   ├── AuthHelper.java  ApiException.java  ApiExceptionHandler.java  Params.java
│   └── config/
│       ├── DataSeeder.java       # inserts the 28 recipes once (CommandLineRunner)
│       ├── WebConfig.java        # serves frontend/dist + images
│       └── SpaController.java    # React Router pages -> index.html
│
├── src/main/resources/
│   ├── application.properties    # MySQL connection, JPA, session cookie
│   └── seed/recipes.json         # 28 sample recipes
│
├── src/test/java/com/mealmate/MealMateApiTests.java   # 47 MockMvc tests (H2)
├── src/test/resources/application-test.properties     # in-memory H2 for tests
│
├── frontend/                     # Vite + React app
│   ├── package.json  vite.config.js  index.html
│   ├── public/images/            # 28 recipe illustrations + fallback.svg
│   └── src/
│       ├── main.jsx  App.jsx  api.js  auth.jsx  toast.jsx  styles.css
│       ├── components/           # Navbar, Footer, RecipeCard, Modal, ProtectedRoute, Spinner,
│       │                         # AssistantWidget (the chat bubble)
│       └── pages/                # Home, Login, Register, Recipes, RecipeDetails,
│                                 # Favorites, MealPlanner, ShoppingList, Dashboard, SmartKitchen
└── docs/                         # API docs, testing report, viva guide, presentation, screenshots
```

---

## 7. Database schema (MySQL)

| Table | Columns | Notes |
|-------|---------|-------|
| **users** | id (PK), username, email (UNIQUE), password_hash, created_at | BCrypt hash, never the plain password |
| **recipes** | id (PK), title, description, image_url, cuisine, category, diet, preparation_time, cooking_time, difficulty, servings, rating, ingredients (TEXT/JSON), instructions (TEXT/JSON), nutritional_information (TEXT/JSON), created_at | category = Breakfast / Lunch / Dinner / Snacks; diet = Vegetarian / Non-Vegetarian |
| **favorites** | id (PK), user_id (FK → users.id), recipe_id (FK → recipes.id), created_at | UNIQUE(user_id, recipe_id) → no duplicate favourites |
| **meal_plans** | id (PK), user_id (FK → users.id), recipe_id (FK → recipes.id), meal_date (DATE), meal_type | UNIQUE(user_id, meal_date, meal_type) → one recipe per slot |
| **shopping_list** | id (PK), user_id (FK → users.id), ingredient_name, quantity, is_purchased, created_at | generated from the planned recipes |

**Relationships:** `User` 1 → many `Favorite`, `MealPlan`, `ShoppingItem`; `Recipe` 1 → many
`Favorite`, `MealPlan` (`@ManyToOne` with `@JoinColumn(name = "user_id")` / `"recipe_id"`).
Every user-owned row stores `user_id`, so each user only sees their own data.

**JSON columns:** `ingredients` = `[{"name": "Onion", "amount": 1, "unit": "medium"}, …]`,
`instructions` = `["step 1", …]`, `nutritional_information` = `{"calories": "320 kcal", …}`.

**Creation:** Hibernate (`spring.jpa.hibernate.ddl-auto=update`) creates the tables on the first
start and `DataSeeder` inserts the 28 recipes only when the table is empty. You only create the
empty database itself.

---

## 8. Main modules

| Module | What it does | Where |
|--------|--------------|-------|
| Authentication | Register, login, logout, BCrypt hashing, session cookie, duplicate email check, validation | `web/AuthController.java`, `model/User.java` |
| Recipe discovery | 28 recipes, search by name / ingredient / cuisine, filters (diet, meal, cuisine type, cuisine, difficulty, time), sorting, pagination | `service/RecipeService.java`, `pages/Recipes.jsx` |
| Recipe details | Image, description, prep / cook / total time, servings, difficulty, ingredients, steps, nutrition, favourite + meal-plan buttons | `web/RecipeController.java`, `pages/RecipeDetails.jsx` |
| Favorites | Add / remove, no duplicates, persisted per user | `web/FavoriteController.java`, `pages/Favorites.jsx` |
| Weekly meal planner | 7 days × 4 slots, add / edit / remove, week navigation, recipe picker dialog | `web/MealPlanController.java`, `pages/MealPlanner.jsx` |
| Shopping list | Generate from meal plan, combine same ingredient + same unit, tick / untick, add, remove, clear | `web/ShoppingController.java`, `service/ShoppingService.java` |
| Dashboard | Recipe / favourite / planned counts, today's meals, this week at a glance, upcoming meals, shopping progress | `web/DashboardController.java`, `pages/Dashboard.jsx` |
| **Smart Kitchen** | Pantry matcher, auto-plan a week, weekly nutrition, "you may also like" | `service/SmartService.java`, `web/SmartController.java`, `pages/SmartKitchen.jsx` |
| **AI assistant** | Chat widget on every page: understands the question, calls the right tool (search, pantry, nutrition, plan, shopping, favourites) and answers with recipe cards | `service/AssistantService.java`, `web/AssistantController.java`, `components/AssistantWidget.jsx` |

---

## 9. API endpoints

Full details with request/response examples: **`docs/API_DOCUMENTATION.md`**.

| Method | Endpoint | Login? | Purpose |
|--------|----------|--------|---------|
| POST | `/api/register` | no | Create account |
| POST | `/api/login` | no | Log in (sets the JSESSIONID cookie) |
| POST | `/api/logout` | no | Log out |
| GET | `/api/me` | yes | Current user (401 when logged out) |
| GET | `/api/session` | no | Current user or `null` |
| GET | `/api/health` | no | Server + database check |
| GET | `/api/recipes` | no | List + filter + paginate recipes |
| GET | `/api/recipes/search?q=` | no | Search recipes |
| GET | `/api/recipes/<id>` | no | Recipe details |
| GET | `/api/recipes/meta` | no | Filter options |
| GET | `/api/favorites` · POST/DELETE `/api/favorites/<recipeId>` | yes | Favourites |
| GET | `/api/meal-plans` · `/week` · POST · PUT/DELETE `/<id>` | yes | Meal planner |
| GET | `/api/shopping-list` · POST · PUT/DELETE `/<id>` · DELETE (clear) | yes | Shopping list |
| POST | `/api/shopping-list/recipe/<id>` | yes | Add a recipe's ingredients (or only the missing ones) |
| GET | `/api/dashboard` | yes | Dashboard summary |
| GET | `/api/recipes/<id>/similar` | no | "You may also like" |
| POST | `/api/pantry/match` | no | Rank recipes by the ingredients you have |
| POST | `/api/smart-plan` | yes | Auto-fill the week |
| GET | `/api/nutrition/week` | yes | Calories / protein per day |
| POST | `/api/assistant/chat` | no | Ask the AI assistant (works logged out for general questions) |

**Status codes:** 200 OK · 201 Created · 400 Bad Request · 401 Not logged in · 404 Not found ·
409 Conflict (duplicate) · 500 Server error.

---

## 10. Installation (Windows)

You need **Java 17 (JDK)**, **Maven 3.9+** (or IntelliJ IDEA, which has Maven inside), **Node.js 18+**
and **MySQL Server** (MySQL 8 or MariaDB).

### Step 1 – Create the database (once)

In MySQL Workbench (or the MySQL command line) run:

```sql
CREATE DATABASE mealmate CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

or open and run `scripts/setup_mysql.sql`.

### Step 2 – Set your MySQL password

Open `src/main/resources/application.properties` and change these two lines:

```properties
spring.datasource.username=${DB_USER:root}
spring.datasource.password=${DB_PASSWORD:}
```

For example `spring.datasource.username=root` and `spring.datasource.password=yourpassword`
(or set the `DB_USER` / `DB_PASSWORD` environment variables and leave the file alone).

### Step 3 – Start the backend

```powershell
cd MealMate
mvn spring-boot:run
```

The first run downloads the libraries (a few minutes). Then open
**http://127.0.0.1:8080/api/health** → `{"status":"ok","database":"jdbc:mysql://localhost:3306/mealmate..."}`.

The tables and the 28 recipes are created automatically on the first start.

### Step 4 – Start the frontend (second terminal)

```powershell
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173**.

---

## 11. How to run the application

| What | Command | URL |
|------|---------|-----|
| Backend (Spring Boot) | `mvn spring-boot:run` | http://127.0.0.1:8080 |
| Frontend (dev) | `cd frontend` → `npm run dev` | http://localhost:5173 |
| Frontend (production build) | `cd frontend` → `npm run build`, then run the backend | http://127.0.0.1:8080 |

You can also build a jar: `mvn clean package` → `java -jar target/mealmate-1.0.0.jar`.

---

## 11b. Deploying on Vercel (container)

Vercel can run the whole app from the `Dockerfile.vercel` at the project root (Spring Boot jar +
the built React app, both in one container; the server listens on `$PORT`, which
`application.properties` already reads).

1. Create a MySQL database somewhere reachable from the internet (Vercel Marketplace, Railway,
   Clever Cloud or db4free.net) and note host, port, database, user, password.
2. On vercel.com → **Add New → Project** → import the GitHub repo `MealMate`.
   Vercel detects the container (`Dockerfile.vercel`) — if it asks for a framework, choose **Container**.
3. Add the environment variables: `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`
   (and `PORT` is set by Vercel automatically).
4. Deploy. The URL looks like `https://mealmate-xxxx.vercel.app`.

> The container runtime on Vercel is in beta: the container scales to zero and starts on the first
> request, and it needs an **external** MySQL (the container filesystem is not persistent).

---

## 11c. Deploying on Render (one click with the Blueprint)

The repo contains `render.yaml`, so Render can create the web service for you:

1. Create a MySQL database that is reachable from the internet (Railway, Clever Cloud or
   db4free.net - Render's own free database is PostgreSQL, not MySQL) and run
   `CREATE DATABASE mealmate CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`
2. On render.com: **New + → Blueprint** → pick the `MealMate` repo → **Apply**.
3. Render asks for `DB_HOST`, `DB_USER`, `DB_PASSWORD` (the values with `sync: false`) - paste them.
4. After the build (~5 min) Render gives you `https://mealmate-xxxx.onrender.com`.

The service uses the free plan: it sleeps after 15 minutes without traffic and wakes in about a
minute, and the health check is `/api/health`.

---

## 12. Testing

```powershell
mvn test
```

All **56 tests** should pass (`Tests run: 56, Failures: 0, Errors: 0`). They run on an in-memory
H2 database in MySQL mode (`src/test/resources/application-test.properties`), so they never touch
your real MySQL data.

See **`docs/TESTING_REPORT.md`** for the test table and the browser walkthrough of the React app.

---

## 13. Future enhancements

- User-submitted recipes with an admin approval screen.
- Recipe ratings and reviews from real users (the `rating` column is ready).
- A servings multiplier that scales the shopping list.
- Ingredient unit conversion (1 cup = 240 ml) so more quantities combine.
- Password reset by email and "remember me".
- Export the shopping list as PDF or share it on WhatsApp.
- Spring Security with roles (admin / user) and JWT for a mobile app.
- Deploy: jar on Render/Railway, MySQL on a managed database.

---

## 14. Documentation index

| File | Contents |
|------|----------|
| `docs/API_DOCUMENTATION.md` | Every endpoint with request/response examples and status codes |
| `docs/TESTING_REPORT.md` | 56 automated tests + browser test results |
| `docs/VIVA_GUIDE.md` | Architecture walk-through, likely viva questions and answers |
| `docs/PRESENTATION.md` | Abstract, problem statement, objectives, existing vs proposed system, advantages, limitations, future scope, conclusion |
| `docs/DEMO_CHECKLIST.md` | 15-step demonstration checklist + screenshot list |
| `docs/architecture.svg` | System architecture diagram |
| `docs/screenshots/` | Screenshots of every page |

---

## 15. Troubleshooting

| Problem | Fix |
|---------|-----|
| `Communications link failure` on startup | MySQL is not running, or the password in `application.properties` is wrong |
| `Unknown database 'mealmate'` | Run the `CREATE DATABASE mealmate ...` line from step 1 |
| `Port 8080 was already in use` | Close the other app or add `server.port=8081` to `application.properties` (and change the Vite proxy target) |
| `mvn` is not recognized | Install Maven or open the project in IntelliJ IDEA and run `MealMateApplication` |
| Frontend shows "Network Error" / 404 on `/api` | The Spring Boot server is not running, or it is not on port 8080 |
| `npm : command not found` | Install Node.js 18+ and reopen the terminal |
| Want to reset the data | `DROP DATABASE mealmate;` then create it again and restart the backend |
