/* =========================================================
   MealMate - dashboard.js
   Loads the summary numbers, upcoming meals and shopping preview.
   ========================================================= */

(function () {
  if (!document.getElementById('statRecipes')) return;

  loadDashboard();

  async function loadDashboard() {
    try {
      const data = await MM.api('/api/dashboard');

      document.getElementById('welcomeText').textContent = 'Welcome back, ' + data.user.username;
      document.getElementById('todayLine').textContent =
        'Today is ' + data.today_date + ' — here is your kitchen at a glance.';
      document.getElementById('statRecipes').textContent = data.stats.total_recipes;
      document.getElementById('statFavorites').textContent = data.stats.favorite_count;
      document.getElementById('statPlanned').textContent = data.stats.planned_meals_count;
      document.getElementById('statShopping').textContent = data.shopping_summary.remaining;

      renderToday(data.today_meals, data.today_date);
      renderWeek(data.week_overview);
      renderUpcoming(data.upcoming_meals);
      renderShopping(data.shopping_summary);
      renderFavorites(data.recent_favorites);
    } catch (err) {
      if (err.status === 401) {
        window.location.href = '/login';
        return;
      }
      MM.toast(err.message, 'error');
    }
  }

  /* ---------- today's schedule ---------- */
  const MEAL_TYPES = ['Breakfast', 'Lunch', 'Dinner', 'Snacks'];
  const MEAL_ICONS = {
    Breakfast: 'bi-sunrise',
    Lunch: 'bi-sun',
    Dinner: 'bi-moon-stars',
    Snacks: 'bi-cup-hot'
  };

  function renderToday(todayMeals, todayDate) {
    const box = document.getElementById('todayMeals');
    const dateEl = document.getElementById('todayDate');
    if (dateEl) dateEl.textContent = todayDate;

    box.innerHTML = MEAL_TYPES.map(function (type) {
      const plan = todayMeals ? todayMeals[type] : null;
      const icon = MEAL_ICONS[type] || 'bi-clock';

      if (plan && plan.recipe) {
        return '<div class="mm-today-row is-filled">' +
          '<span class="mm-today-slot"><i class="bi ' + icon + '"></i> ' + type + '</span>' +
          '<a class="mm-today-recipe" href="/recipes/' + plan.recipe.id + '">' +
            MM.esc(plan.recipe.title) + '</a>' +
        '</div>';
      }

      return '<div class="mm-today-row">' +
        '<span class="mm-today-slot"><i class="bi ' + icon + '"></i> ' + type + '</span>' +
        '<span class="mm-today-empty">Nothing planned</span>' +
        '<a class="mm-today-add" href="/meal-planner">Add</a>' +
      '</div>';
    }).join('');
  }

  /* ---------- weekly overview strip ---------- */
  function renderWeek(week) {
    const box = document.getElementById('weekStrip');
    if (!week || !week.length) {
      box.innerHTML = '<p class="mm-muted mb-0">No week data yet.</p>';
      return;
    }

    box.innerHTML = week.map(function (day) {
      const dots = MEAL_TYPES.map(function (type) {
        const recipe = day.meals[type];
        const title = type + ': ' + (recipe || 'not planned');
        return '<span class="mm-week-dot ' + (recipe ? 'is-on' : '') + '" title="' + MM.esc(title) + '"></span>';
      }).join('');

      return '<div class="mm-week-day ' + (day.is_today ? 'is-today' : '') + '">' +
        '<span class="mm-week-name">' + day.day_name.slice(0, 3) + '</span>' +
        '<span class="mm-week-date">' + day.short_date + '</span>' +
        '<span class="mm-week-dots">' + dots + '</span>' +
        '<span class="mm-week-count">' + day.meal_count + '/4</span>' +
      '</div>';
    }).join('');
  }

  function renderUpcoming(meals) {
    const box = document.getElementById('upcomingMeals');

    if (!meals.length) {
      box.innerHTML = '<div class="mm-empty mm-empty-sm">' +
        '<i class="bi bi-calendar-x"></i><h6>No upcoming meals</h6>' +
        '<p class="mm-muted">Open the meal planner to add something delicious.</p>' +
        '<a href="/meal-planner" class="btn btn-sm mm-btn-primary">Plan my week</a></div>';
      return;
    }

    box.innerHTML = '<ul class="mm-upcoming-list">' + meals.map(function (meal) {
      const r = meal.recipe || {};
      return '<li>' +
        '<img src="' + MM.esc(r.image_url || '/static/images/fallback.svg') + '" alt="' + MM.esc(r.title || '') + '" ' +
             'onerror="this.onerror=null;this.src=\'/static/images/fallback.svg\'">' +
        '<div class="mm-upcoming-info">' +
          '<a href="/recipes/' + (r.id || '') + '">' + MM.esc(r.title || 'Recipe') + '</a>' +
          '<span>' + meal.day_name + ' · ' + meal.meal_type + '</span>' +
        '</div>' +
        '<span class="mm-upcoming-date">' + meal.meal_date + '</span>' +
      '</li>';
    }).join('') + '</ul>';
  }

  function renderShopping(summary) {
    const text = document.getElementById('shoppingSummaryText');
    const preview = document.getElementById('shoppingPreview');

    if (!summary.total) {
      text.textContent = 'Your shopping list is empty. Generate it from your meal plan.';
      preview.innerHTML = '';
      return;
    }

    text.textContent = summary.purchased + ' of ' + summary.total + ' items already purchased · ' +
                       summary.remaining + ' left to buy.';

    preview.innerHTML = summary.items.map(function (item) {
      return '<li><i class="bi bi-circle"></i> ' + MM.esc(item.ingredient_name) +
             (item.quantity ? ' <span class="mm-muted">(' + MM.esc(item.quantity) + ')</span>' : '') + '</li>';
    }).join('') + (summary.remaining > summary.items.length
      ? '<li class="mm-muted">+' + (summary.remaining - summary.items.length) + ' more items…</li>' : '');
  }

  function renderFavorites(favorites) {
    const box = document.getElementById('recentFavorites');

    if (!favorites.length) {
      box.innerHTML = '<div class="col-12"><div class="mm-empty mm-empty-sm">' +
        '<i class="bi bi-heart"></i><h6>No favorites yet</h6>' +
        '<p class="mm-muted">Tap the heart on any recipe to save it here.</p>' +
        '<a href="/recipes" class="btn btn-sm mm-btn-primary">Browse recipes</a></div></div>';
      return;
    }

    box.innerHTML = favorites.map(MM.recipeCard).join('');
  }
})();
