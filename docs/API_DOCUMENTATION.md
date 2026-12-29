# MealMate – API Documentation

Base URL (local): `http://127.0.0.1:8080`

- All endpoints send and receive **JSON**.
- Authentication uses a **server-side HttpSession** (the browser stores the `JSESSIONID` cookie).
  After `POST /api/login` every later request from the same browser is authenticated.
- Protected endpoints answer `401 {"error": "Authentication required. Please log in."}` when there
  is no session.

---

## 1. Authentication

### POST /api/register

Request body:

```json
{ "username": "Jagadeesh", "email": "jagadeesh@example.com", "password": "secret123" }
```

| Status | Response |
|--------|----------|
| 201 | `{"message": "Account created successfully.", "user": {...}}` (also logs the user in) |
| 400 | `{"error": "Please fix the highlighted fields.", "errors": {"email": "..."}}` |
| 409 | `{"error": "An account with this email already exists."}` |

Validation rules: username ≥ 3 characters, valid email format, password ≥ 6 characters,
email is stored in lowercase and must be unique.

### POST /api/login

```json
{ "email": "jagadeesh@example.com", "password": "secret123" }
```

- `200` → `{"message": "Logged in successfully.", "user": {...}}`
- `400` → missing email or password
- `401` → `{"error": "Invalid email or password."}`

### POST /api/logout

Clears the session. Returns `200 {"message": "Logged out successfully."}`.

### GET /api/me  *(login required)*

Returns `200 {"user": {"id": 1, "username": "...", "email": "...", "created_at": "..."}}`.

---

## 2. Recipes

### GET /api/recipes

Query parameters (all optional):

| Parameter | Example | Meaning |
|-----------|---------|---------|
| `q` | `paneer` | Matches title, description, cuisine or ingredients |
| `diet` | `Vegetarian` | `Vegetarian` or `Non-Vegetarian` |
| `category` | `Breakfast` | Breakfast / Lunch / Dinner / Snacks |
| `cuisine_group` | `indian` | `indian` = South Indian + North Indian, `international` = every other cuisine |
| `cuisine` | `South Indian` | Exact cuisine name |
| `difficulty` | `Easy` | Easy / Medium / Hard |
| `max_time` | `30` | preparation_time + cooking_time ≤ value (minutes) |
| `sort` | `rating` | `rating` (default), `time`, `title`, `newest` |
| `page` | `1` | Page number |
| `per_page` | `12` | Page size (1–50) |

Response `200`:

```json
{
  "recipes": [
    { "id": 1, "title": "Masala Dosa", "description": "...", "image_url": "/static/images/masala-dosa.svg",
      "cuisine": "South Indian", "category": "Breakfast", "diet": "Vegetarian",
      "preparation_time": 20, "cooking_time": 20, "total_time": 40,
      "difficulty": "Medium", "servings": 2, "rating": 4.6, "is_favorite": false }
  ],
  "total": 28, "page": 1, "per_page": 12, "pages": 3
}
```

### GET /api/recipes/search?q=<term>

Same filters and response as above. `q` is required — an empty value returns
`400 {"error": "Please provide a search term (q)."}`.

### GET /api/recipes/{id}

Returns `200 {"recipe": {...}}` with the extra fields:

```json
{
  "ingredients": [ { "name": "Dosa batter", "amount": 2, "unit": "cups" } ],
  "instructions": [ "Boil the potatoes ...", "Heat oil ..." ],
  "nutritional_information": { "calories": "320 kcal", "protein": "8 g", "carbs": "48 g", "fat": "10 g", "fiber": "4 g" },
  "is_favorite": true
}
```

`404` when the id does not exist.

### GET /api/recipes/meta

Returns the filter options:

```json
{
  "cuisines": ["Chinese", "Continental", "Italian", "Mediterranean", "North Indian", "South Indian", "Thai"],
  "cuisine_groups": { "Indian": ["North Indian", "South Indian"], "International": ["Chinese", "Continental", "Italian", "Mediterranean", "Thai"] },
  "categories": ["Breakfast", "Lunch", "Dinner", "Snacks"],
  "diets": ["Vegetarian", "Non-Vegetarian"],
  "difficulties": ["Easy", "Medium", "Hard"],
  "total": 28
}
```

---

## 3. Favorites *(all login required)*

| Method | Endpoint | Success | Errors |
|--------|----------|---------|--------|
| GET | `/api/favorites` | `200 {"favorites": [...], "total": n}` | 401 |
| POST | `/api/favorites/{recipe_id}` | `201 {"message": "...", "favorite": {...}}` | 401, 404 recipe missing, 409 already saved |
| DELETE | `/api/favorites/{recipe_id}` | `200 {"message": "Recipe removed from favorites."}` | 401, 404 not saved |

---

## 4. Meal planner *(all login required)*

### GET /api/meal-plans

Optional `start=YYYY-MM-DD` and `end=YYYY-MM-DD` filters.
Returns `{"meal_plans": [{"id": 3, "recipe_id": 1, "meal_date": "2026-01-05", "meal_type": "Lunch", "recipe": {...}}], "total": n}`.

### GET /api/meal-plans/week?start=YYYY-MM-DD

The grid used by the planner page (defaults to the current week).

```json
{
  "start": "2025-12-29", "end": "2026-01-04",
  "meal_types": ["Breakfast", "Lunch", "Dinner", "Snacks"],
  "days": [
    { "date": "2025-12-29", "day_name": "Monday", "short_date": "29 Dec", "is_today": true,
      "meals": { "Breakfast": null, "Lunch": {"id": 5, "recipe": {...}}, "Dinner": null, "Snacks": null } }
  ]
}
```

### POST /api/meal-plans

```json
{ "recipe_id": 1, "meal_date": "2026-01-05", "meal_type": "Lunch" }
```

| Status | Meaning |
|--------|---------|
| 201 | `{"message": "'Masala Dosa' added to Lunch.", "meal_plan": {...}}` |
| 400 | missing recipe_id, bad date format, or meal_type not in Breakfast/Lunch/Dinner/Snacks |
| 404 | recipe not found |
| 409 | that day + meal slot already has a meal (edit or delete it first) |

### PUT /api/meal-plans/{id}

Body can contain any of `recipe_id`, `meal_date`, `meal_type`.
`200` on success, `400` invalid value, `404` not yours / not found, `409` slot clash.

### DELETE /api/meal-plans/{id}

`200 {"message": "Meal removed from your plan."}`, `404` when not found.

---

## 5. Shopping list *(all login required)*

### GET /api/shopping-list

```json
{ "items": [ {"id": 1, "ingredient_name": "Onion", "quantity": "4 large", "is_purchased": false} ],
  "total": 10, "purchased": 1, "remaining": 9 }
```

### POST /api/shopping-list

**A) Generate from the meal plan** – body `{}` (optional `start_date`, `end_date`):

- Reads every planned recipe, adds up the same ingredient (same name + unit),
- keeps the `is_purchased` tick of items that are already on the list,
- removes items that are no longer needed.

`200 {"message": "Shopping list generated with 10 combined ingredients.", "items": [...], "total": ..., "purchased": ..., "remaining": ...}`
`400 {"error": "No meals planned yet. Add meals in the Meal Planner first."}`

**B) Add one manual item** – body `{"ingredient_name": "Milk", "quantity": "1 L"}` → `201`.

### PUT /api/shopping-list/{id}

Body `{"is_purchased": true}` (or `quantity`, `ingredient_name`). `200` on success, `404` not found.

### DELETE /api/shopping-list/{id}

`200 {"message": "Item removed from your shopping list."}`, `404` not found.

### DELETE /api/shopping-list  *(clear the whole list)*

`200 {"message": "Cleared 12 item(s) from your shopping list.", "deleted": 12}`

The list of the logged-in user only — other users' items are never touched.

---

## 6. Dashboard *(login required)*

### GET /api/dashboard

```json
{
  "user": { "id": 1, "username": "Jagadeesh", "email": "..." },
  "today_date": "2025-12-30",
  "stats": { "total_recipes": 28, "favorite_count": 3, "planned_meals_count": 5 },
  "today_meals": { "Breakfast": null, "Lunch": null,
                   "Dinner": { "id": 4, "meal_type": "Dinner", "recipe": {...} }, "Snacks": null },
  "week_overview": [
    { "date": "2025-12-29", "day_name": "Monday", "short_date": "29 Dec",
      "is_today": false, "meal_count": 1,
      "meals": { "Breakfast": "Masala Dosa", "Lunch": null, "Dinner": null, "Snacks": null } }
  ],
  "upcoming_meals": [ { "id": 4, "meal_date": "2025-12-30", "day_name": "Tuesday",
                        "meal_type": "Breakfast", "recipe": {...} } ],
  "shopping_summary": { "total": 10, "purchased": 2, "remaining": 8, "items": [...] },
  "recent_favorites": [ { "id": 1, "title": "Masala Dosa", ... } ]
}
```

---

## 6b. AI assistant

### POST /api/assistant/chat

Body: `{"message": "what can I cook with paneer?"}` — works logged out for general questions;
personal answers (plan, nutrition, shopping, favourites) need the session cookie.

```json
{
  "reply": "You have onion, tomato, rice. I found 21 recipe(s) you can cook - best match: Rajma Chawal (30% of its ingredients).",
  "intent": "pantry",
  "recipes": [ { "id": 14, "title": "Rajma Chawal", "image_url": "/images/rajma-chawal.svg",
                 "category": "Lunch", "total_time": 50, "match_percent": 30 } ],
  "links": [ { "label": "Open Smart Kitchen", "href": "/smart" } ],
  "suggestions": ["Quick dinner under 30 minutes", "What can I cook with paneer?", "My shopping list"]
}
```

`intent` is one of: `greeting`, `help`, `pantry`, `recipe_search`, `plan`, `nutrition`,
`shopping`, `favorites`, `faq`, `unknown`. `400 {"error": "Please type a message."}` for an empty message.

---

## 7. Frontend routes (React Router, not API)

The UI is a Vite + React single-page app in `frontend/`. Spring Boot serves the built files at `/`
(after `npm run build`) and Vite serves them on port 5173 during development (proxy `/api` → 8080).
The routes below live in the browser, so they all return the same `index.html`:

| Route | Page component | Access |
|-------|----------------|--------|
| `/` | Home | public |
| `/login`, `/register` | Login, Register | public (redirect to /dashboard when logged in) |
| `/recipes` | Recipes (search + filters) | public |
| `/recipes/:id` | RecipeDetails | public |
| `/smart` | SmartKitchen (cook from what you have) | public (adding to a list needs login) |
| `/favorites` | Favorites | login required |
| `/meal-planner` | MealPlanner | login required |
| `/shopping-list` | ShoppingList | login required |
| `/dashboard` | Dashboard | login required |

Protected pages are wrapped by `<ProtectedRoute>` — it asks `GET /api/session` and redirects to
`/login` when nobody is signed in. Every protected API still answers `401` JSON on its own.

---

## 7b. Session + health helpers

| Method | Endpoint | Purpose |
|--------|----------|---------|
| GET | `/api/session` | Public: `{"user": {...}}` or `{"user": null}` — used by the React app on load (no 401 noise) |
| GET | `/api/health` | `{"status": "ok", "database": "mysql+pymysql://root@localhost:3306/mealmate"}` |

---

## 7c. Smart Kitchen endpoints

### GET /api/recipes/{id}/similar

"You may also like": up to 4 recipes ranked by ingredient overlap (Jaccard similarity) plus the
same cuisine. `404` when the recipe does not exist.

```json
{ "recipes": [ { "id": 12, "title": "Palak Paneer", "shared_ingredients": 3, ... } ] }
```

### POST /api/pantry/match

Body: `{"ingredients": "onion, tomato, rice"}` (a string or a list).
Matching is case-insensitive and partial (`onion` matches `Red onion`).

```json
{
  "pantry": ["onion", "tomato", "rice"],
  "total": 21,
  "recipes": [
    { "id": 14, "title": "Rajma Chawal", "match_percent": 30,
      "matched": ["Onion", "Tomato", "Rice"],
      "missing": [{"name": "Kidney beans", "amount": 1, "unit": "cup"}, ...] }
  ]
}
```

`400 {"error": "Please enter at least one ingredient you have."}` when the list is empty.

### POST /api/smart-plan  *(login required)*

Fills the week automatically. Body (all optional):

```json
{ "start_date": "2026-03-02", "diet": "Vegetarian", "max_time": 45, "replace": false }
```

The algorithm scores every candidate recipe: rating + 3 when the recipe's category matches the
meal slot + 1.5 for Lunch/Dinner flexibility − 2.5 per time the recipe is already used this week
− 0.5 when the same cuisine is already planned that day. It never overwrites an existing meal
unless `replace: true`.

```json
{ "message": "Smart plan filled 26 meal slot(s). 2 existing meal(s) kept.",
  "filled": 26, "kept": 2, "start": "2025-12-29" }
```

`400` when no recipe matches the preferences.

### GET /api/nutrition/week?start=YYYY-MM-DD  *(login required)*

Adds up the nutrition of every planned recipe per day (values are per serving).

```json
{
  "start": "2025-12-29", "end": "2026-01-04",
  "days": [ { "date": "2025-12-29", "day_name": "Monday", "meals": 4,
              "calories": 1690, "protein": 62.5, "carbs": 210.0, "fat": 48.0 } ],
  "totals": { "calories": 9070, "protein": 340.5, "carbs": 1180.0, "fat": 270.0 },
  "average": { "calories": 1295.7, "protein": 48.6, "carbs": 168.6, "fat": 38.6 }
}
```

### POST /api/shopping-list/recipe/{recipe_id}  *(login required)*

Adds a recipe's ingredients to the shopping list, skipping the ones already there.
Body `{"only": ["Salt", "Oil"]}` adds just those (used by the "Add missing" button on the
Smart Kitchen page). Response: `{"message": "Added 6 ingredient(s) ...", "added": 6}`.

---

## 8. Quick test with the browser console

```js
// 1. register (also logs in)
await fetch('/api/register', {method:'POST', headers:{'Content-Type':'application/json'},
  body: JSON.stringify({username:'Demo', email:'demo@example.com', password:'secret123'})}).then(r => r.json());

// 2. add a favourite
await fetch('/api/favorites/1', {method:'POST'}).then(r => r.json());

// 3. plan a meal for today
await fetch('/api/meal-plans', {method:'POST', headers:{'Content-Type':'application/json'},
  body: JSON.stringify({recipe_id:1, meal_date:new Date().toISOString().slice(0,10), meal_type:'Lunch'})}).then(r => r.json());

// 4. generate the shopping list
await fetch('/api/shopping-list', {method:'POST', headers:{'Content-Type':'application/json'}, body:'{}'}).then(r => r.json());
```
