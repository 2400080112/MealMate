# MealMate – API Documentation

Base URL (local): `http://127.0.0.1:5000`

- All endpoints send and receive **JSON**.
- Authentication uses a **Flask session cookie**. After `POST /api/login` the browser stores the
  cookie automatically; every later request from the same browser is authenticated.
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

## 7. Page routes (HTML, not JSON)

| Route | Template | Access |
|-------|----------|--------|
| `/` | index.html | public |
| `/login`, `/register` | login.html, register.html | public (redirect to /dashboard if already logged in) |
| `/recipes` | recipes.html | public |
| `/recipes/<id>` | recipe_details.html | public |
| `/dashboard` | dashboard.html | login required |
| `/favorites` | favorites.html | login required |
| `/meal-planner` | meal_planner.html | login required |
| `/shopping-list` | shopping_list.html | login required |

Protected pages redirect to `/login`; protected APIs return `401` JSON.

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
