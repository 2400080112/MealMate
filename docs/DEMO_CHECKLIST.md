# MealMate – Demonstration Checklist

## Before you start

**Terminal 1 – backend**

```powershell
.\venv\Scripts\Activate.ps1
mvn spring-boot:run
```

**Terminal 2 – frontend**

```powershell
cd frontend
npm run dev
```

Open **http://localhost:5173**. Have a second tab ready with `docs/architecture.svg`.

---

## The 15-step demonstration (in this order)

| # | Step | What to say / what to show |
|---|------|----------------------------|
| 1 | Open the MealMate homepage | "This is the landing page — hero search, six category tiles, top rated recipes loaded from the database, and the three-step explanation." |
| 2 | Register a new account | Fill username, email, password, confirm → lands on the dashboard with 0 counts. Mention validation and password hashing. |
| 3 | Login | Log out, then log in again with the same account. Mention the session cookie. |
| 4 | Explore recipes | Click **Recipes** — 28 recipes, 12 per page, pagination works. |
| 5 | Search | Type `paneer` (try `PANEER` to show it is case-insensitive) — cards update live. |
| 6 | Apply filters | Cuisine type = Indian, Difficulty = Easy, Time = under 45 min → count drops. Then press **Clear filters**. |
| 7 | Open recipe details | Click a card — image, prep / cook / total time, servings, difficulty, ingredients, steps, nutrition. |
| 8 | Add to favorites | Click **Add to favorites**, then **Add to meal plan** → choose today + Dinner → confirm. |
| 9 | Open the favorites page | The recipe is there; press the heart to show removal (then add it back if you like). |
| 10 | Create a weekly meal plan | **Meal Planner** → "Add meal" on a slot → search in the picker → pick a recipe. Add 3–4 meals. Show edit (pencil) and remove (trash). |
| 11 | View the saved meal schedule | Use **Previous / Next / This week**; today's card is highlighted. |
| 12 | Generate the grocery shopping list | **Shopping List** → "Generate from meal plan" → items appear with combined quantities (e.g. Onion 2 medium). |
| 13 | Mark purchased ingredients | Tick two items — they move to the **Purchased** section, the progress bar and % update. Show **Clear list** (optional). |
| 14 | View the dashboard | 4 live statistics, today's meals, this week at a glance, upcoming meals, shopping progress, quick navigation. |
| 15 | Logout | Press **Logout** → open `/dashboard` directly → it redirects to `/login`. This shows the pages are protected. |

**Extra (if time allows):** open DevTools → Network tab and show one API call returning JSON;
then run `mvn test` and show 56 tests passing.

---

## Screenshots checklist

Take these for the report (ready-made ones are in `docs/screenshots/`).
Desktop shots at 1280×800, mobile shots at 390×844.

| # | Screenshot | What must be visible | Ready file |
|---|-----------|----------------------|-----------|
| 1 | Home page | Hero, search, Explore Recipes / Plan Your Meals buttons, 6 tiles, top rated cards | `01-home.png` |
| 2 | Registration page | Form with validation messages | take fresh |
| 3 | Login page | Email + password form | take fresh |
| 4 | Recipe discovery | Filter bar (search, diet, meal, cuisine type, cuisine, difficulty, time, sort) + cards | `03-recipes.png` |
| 5 | Search result | `?q=paneer` with the result count line | take fresh |
| 6 | Filtered result | Indian + Easy + under 45 min | `03b-recipes-filtered.png` |
| 7 | Recipe details | Image, 5 fact boxes, buttons, ingredients, steps, nutrition | `04-recipe-details.png` |
| 8 | Add-to-plan modal | Date + meal dropdown | take fresh |
| 9 | Favorites page | Saved card with filled heart | `05-favorites.png` |
| 10 | Weekly meal planner | 7 day cards × 4 slots, today highlighted | `06-planner.png` |
| 11 | Recipe picker modal | Search box + recipe list | `07-planner-after-add.png` |
| 12 | Shopping list (generated) | To buy / Purchased sections, progress bar | `08-shopping-list.png` |
| 13 | Shopping list after ticking | Purchased section + updated progress | take fresh |
| 14 | Dashboard | 4 stat cards, today's meals, week strip, upcoming meals, shopping progress | `09-dashboard-filled.png` |
| 15 | Mobile pages | Home + dashboard + planner in one column | `10-mobile-home.png`, `11-mobile-recipes.png` |
| 16 | Database | MySQL Workbench showing the `mealmate` schema — 5 tables | take fresh |
| 17 | Tests passing | Terminal with `mvn test` → Tests run: 56, Failures: 0 | take fresh |
| 18 | Terminal | `mvn spring-boot:run` output with the local URL | take fresh |

**Database screenshot tip:** open **MySQL Workbench** → your `mealmate` connection → Schemas →
`mealmate` → Tables: `users`, `recipes`, `favorites`, `meal_plans`, `shopping_list`. Right-click
`recipes` → "Select Rows" to show the 28 seeded recipes.

**AI assistant bonus (30 seconds):** press the **Ask AI** button (bottom-right) → type "I have onion, tomato, rice" → show the recipe cards → click a suggestion chip.

**Smart Kitchen bonus steps (30 seconds):** open **Smart** in the navbar, type `onion, tomato, rice`
→ matches appear with % badges → press **Add missing** → the shopping list gains the missing items.
Then **Meal Planner → Auto-plan week → Fill my week** and show the calories per day on the
dashboard.
