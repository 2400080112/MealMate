# MealMate – Project Presentation Pack

Everything you need for the academic presentation and the report. Read this before the viva;
`docs/VIVA_GUIDE.md` has the longer question bank.

---

## 1. Abstract

MealMate is a full-stack web application that brings recipe discovery, weekly meal planning and
grocery shopping into one place. Built with a Java Spring Boot REST API (Spring Data JPA / Hibernate) on MySQL, and a React 18 +
Vite single-page frontend, it lets a user register,
search and filter a catalogue of 28 recipes, read complete recipes with ingredients and
step-by-step instructions, save favourites, plan breakfast, lunch, dinner and snacks for all seven
days of the week, and then generate a combined grocery shopping list from that plan. Every record
belongs to the logged-in user, passwords are stored as hashes, and the whole application runs
locally with two commands — `mvn spring-boot:run` for the API and `npm run dev` for the UI.

---

## 2. Problem statement

Cooking at home needs three decisions every week: what to cook, what to buy, and how to fit it
into the week. Today these live in different places — recipe videos, screenshots, notes apps and
handwritten shopping lists. The result is repeated ingredients in the kitchen, wasted food,
last-minute takeaway orders and a lot of time spent deciding.

**Existing systems** (recipe websites and video channels) stop at showing a recipe. They do not
plan a week, they do not remember what a particular user likes, and they do not produce a
shopping list.

---

## 3. Objectives

1. Store recipes in a relational database instead of hardcoded HTML.
2. Provide secure user accounts (registration, login, logout, hashed passwords, sessions).
3. Provide search by name, ingredient and cuisine, with filters for diet, meal type, cuisine
   type, cuisine, difficulty and cooking time.
4. Show complete recipe details — ingredients with quantities, steps, nutrition, timings.
5. Let users save favourites and keep them across logins.
6. Provide a 7-day × 4-slot meal planner with add, edit and delete.
7. Generate a combined shopping list from the meal plan, with purchased tracking and a clear option.
8. Show a dashboard with live statistics, today's meals, this week's overview and shopping progress.
9. Keep the code simple, well-structured and testable (33 automated tests).

---

## 4. Existing system vs proposed system

| | Existing system (recipe websites / apps) | Proposed system (MealMate) |
|---|---|---|
| Data | Static pages, no user data | MySQL database with 5 related tables (JPA / Hibernate) |
| Search | Keyword search only | Name / ingredient / cuisine search + 6 filters |
| Personalisation | None | Per-user favourites, meal plans, shopping list |
| Weekly planning | Not available | 7 days × Breakfast / Lunch / Dinner / Snacks |
| Grocery list | Manual | Generated from planned recipes, duplicates combined |
| Progress tracking | None | Tick purchased items, progress bar, dashboard counts |
| Access control | None | Session login, every query filtered by `user_id` |

---

## 5. Proposed system – module list

1. **Authentication** – register, login, logout, session cookie, Werkzeug password hashing.
2. **Recipe discovery** – 28 recipes, search, multi-filter, sort, pagination.
3. **Recipe details** – full recipe page with ingredients, steps, nutrition, timings.
4. **Favorites** – add / remove, no duplicates, per user.
5. **Weekly meal planner** – 7 days × 4 meal slots, recipe picker modal, edit and remove.
6. **Shopping list** – generated from the plan, combined by ingredient + unit, tick, remove, clear.
7. **Dashboard** – live statistics, today's meals, week overview, upcoming meals, shopping progress.
8. **Homepage** – hero search, category tiles, top rated recipes, how it works.

---

## 5b. Innovative features ("Smart Kitchen")

Four features go beyond a normal CRUD project — all computed from the app's own data, no AI key
needed:

1. **Cook from what you have (pantry matcher)** – the user types the ingredients in the kitchen and
   MealMate ranks every recipe by match percentage, shows what is missing, and can push *only the
   missing items* into the shopping list (`POST /api/pantry/match`,
   `POST /api/shopping-list/recipe/{id}` with `only`).
2. **Auto-plan my week** – one click fills all 28 slots: it respects diet and a time limit, prefers
   breakfast recipes for breakfast, avoids repeating a dish and never overwrites a meal the user
   already chose (`POST /api/smart-plan`).
3. **Weekly nutrition insights** – calories, protein, carbs and fat are parsed from each recipe and
   summed per day; the planner shows kcal per day and the dashboard draws the week
   (`GET /api/nutrition/week`).
4. **"You may also like"** – a Jaccard similarity over ingredient sets plus a cuisine bonus
   suggests four similar recipes on every recipe page (`GET /api/recipes/{id}/similar`).

5. **AI assistant (agent)** – a chat widget on every page. It understands the question (intent
   detection), calls the right internal tool (recipe search, pantry matcher, nutrition, meal plan,
   shopping list, favourites) and answers with recipe cards, links and follow-up suggestions.
   It needs no external AI key, so it works offline during the demo (`POST /api/assistant/chat`).

## 6. Advantages

- One place for discovery → planning → shopping.
- Real database with relationships and constraints — data survives restarts.
- Private per-user data; passwords are hashed, never stored in plain text.
- Combined shopping list saves money and avoids duplicate purchases.
- Modern stack: Java Spring Boot REST API + React (Vite) SPA + MySQL — the same shape as a real product.
- Responsive Bootstrap 5 UI that works on desktop, tablet and mobile.
- Clean structure (models / routes / templates / static) that is easy to extend.
- 33 automated tests plus a browser walkthrough give confidence in the features.

---

## 7. Limitations

- Recipe images are local SVG illustrations, not photographs (kept offline-friendly).
- One recipe per meal slot per day is enforced by a unique constraint.
- Shopping list combines only quantities with the same unit (2 tsp and 100 g stay separate).
- No password reset by email and no email verification.
- It is a local setup: MySQL must be running and the database created once by hand.
- Bootstrap CSS/icons are loaded from a CDN, so the first load needs internet.
- No admin panel to add recipes (recipes come from `seed_data.py`).

---

## 8. Future scope

- Admin panel and user-submitted recipes with approval.
- Ratings and reviews from real users.
- Servings multiplier that scales the shopping list.
- Unit conversion (cups ↔ ml, g ↔ kg) so more quantities combine.
- Meal plan templates ("copy last week") and nutrition totals per day.
- Export the shopping list as PDF / share on WhatsApp.
- Deploy the jar on Render / Railway with a managed MySQL.
- Progressive Web App version with offline recipe browsing.

---

## 9. Conclusion

MealMate meets its objective: a beginner-friendly, genuinely functional full-stack application
that connects recipe discovery, weekly meal planning and grocery shopping in one database-backed
system. Every page talks to the Spring Boot REST API, every feature is stored in MySQL per user, and
the whole project is covered by automated tests and documented for demonstration. The design is
simple enough to explain in a viva and structured enough to be extended with features like
ratings, unit conversion or deployment.

---

## 10. Frequently asked viva questions

**1. What is the architecture of your project?**
A three-tier architecture: the browser (React + Bootstrap + Fetch API), the Java Spring Boot
backend (@RestController classes + service layer), and MySQL through Spring Data JPA / Hibernate. The React app in the browser
never touches the database directly — it only calls the API.

**2. Why Spring Boot and not plain Servlets/JSP?**
Spring Boot removes the boilerplate: one dependency (spring-boot-starter-web) gives an embedded
Tomcat server, JSON conversion with Jackson and dependency injection; spring-boot-starter-data-jpa
gives repositories without writing SQL. The project stays small but follows the structure of a
real Java enterprise application (controller → service → repository → entity).

**3. How does authentication work?**
On login the user id is stored in the server-side `HttpSession` (the browser keeps only the
JSESSIONID cookie). Every protected controller method calls `auth.require(session)`, which reads
the id and throws a 401 JSON error when nobody is signed in. Passwords are hashed with BCrypt
(`spring-security-crypto`).

**4. How do you stop one user from seeing another user's data?**
Every user-owned query filters by `user_id` from the session, for example
`Favorite.query.filter_by(user_id=user.id)`, and single-row operations use
`filter_by(id=..., user_id=user.id)` so another user's id simply returns 404. There is a test
for this (`test_user_data_is_isolated`).

**5. How do you prevent duplicate favourites and double-booking a meal slot?**
With unique constraints in the database — `UNIQUE(user_id, recipe_id)` on `favorites` and
`UNIQUE(user_id, meal_date, meal_type)` on `meal_plans` — plus an explicit check in the route that
returns HTTP 409 with a readable message.

**6. How does the search work? Is it safe from SQL injection?**
The search builds a JPA `Specification` (Criteria API) with `lower(...) like :param` bound parameters on title, description, cuisine and the
ingredients JSON text, so user input is never concatenated into SQL. It is case-insensitive and
works for ingredients like "toor dal".

**7. How is the shopping list generated?**
`POST /api/shopping-list` reads every meal plan of the user, loops through each recipe's
ingredients and sums the amounts in a dictionary keyed by `(ingredient name, unit)`. Same name +
same unit is added (1 medium + 1 medium = 2 medium); different units stay separate.

**8. How do you store ingredients and instructions?**
As JSON text inside the `recipes` table. The `Recipe` model has helper methods
(`ingredients_list()`, `instructions_list()`, `nutrition_dict()`) that parse them with `json.loads`
before sending them to the frontend.

**9. What happens if the server restarts? Do you lose data?**
No. Everything is in the MySQL database `mealmate`. On startup `db.create_all()` keeps
existing tables, and `seed_recipes()` inserts recipes only when the table is empty.

**10. How does the frontend update without a page reload?**
The Fetch API. `MM.api()` in `static/js/main.js` wraps `fetch()`, sends JSON and throws readable
errors; each page script (`recipes.js`, `planner.js`, `shopping.js`, `dashboard.js`) re-renders
the part of the page that changed and shows a Bootstrap toast for success or failure.

**11. How did you test the project?**
56 automated JUnit 5 + MockMvc tests against an in-memory H2 database (authentication, filters, favourites,
planner CRUD, shopping generation, dashboard, user isolation, page protection) plus a manual
browser walkthrough of all 9 pages at desktop and mobile sizes, checking the console for errors.

**12. What would you improve if you had more time?**
Ratings and reviews, unit conversion in the shopping list, a servings multiplier, an admin panel
for recipes, and deploying with PostgreSQL.
