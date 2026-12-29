/* =========================================================
   MealMate - recipes.js
   Recipe discovery page (search + filters + pagination)
   and the recipe details page.
   ========================================================= */

(function () {
  const grid = document.getElementById('recipeGrid');
  const detailBox = document.getElementById('recipeDetail');

  if (grid) initDiscovery();
  if (detailBox) initDetails();

  /* ---------------------------------------------------------
     DISCOVERY PAGE
     --------------------------------------------------------- */
  function initDiscovery() {
    const searchInput = document.getElementById('searchInput');
    const dietFilter = document.getElementById('dietFilter');
    const categoryFilter = document.getElementById('categoryFilter');
    const cuisineGroupFilter = document.getElementById('cuisineGroupFilter');
    const cuisineFilter = document.getElementById('cuisineFilter');
    const difficultyFilter = document.getElementById('difficultyFilter');
    const timeFilter = document.getElementById('timeFilter');
    const sortFilter = document.getElementById('sortFilter');
    const clearBtn = document.getElementById('clearFilters');
    const countEl = document.getElementById('resultCount');
    const pagination = document.getElementById('pagination');

    let currentPage = 1;
    let debounceTimer = null;

    // 1. Pre-fill the filters from the URL (?q=dosa&category=Lunch ...)
    const params = new URLSearchParams(window.location.search);
    searchInput.value = params.get('q') || '';
    if (params.get('diet')) dietFilter.value = params.get('diet');
    if (params.get('category')) categoryFilter.value = params.get('category');
    if (params.get('cuisine_group')) cuisineGroupFilter.value = params.get('cuisine_group');
    if (params.get('difficulty')) difficultyFilter.value = params.get('difficulty');
    if (params.get('max_time')) timeFilter.value = params.get('max_time');
    if (params.get('sort')) sortFilter.value = params.get('sort');

    // 2. Fill the cuisine dropdown from the API (and narrow it by cuisine type)
    let metaInfo = null;

    function fillCuisineOptions(group) {
      const selected = cuisineFilter.value;
      cuisineFilter.innerHTML = '<option value="">All cuisines</option>';
      let list = [];
      if (metaInfo) {
        if (group === 'indian') list = metaInfo.cuisine_groups.Indian;
        else if (group === 'international') list = metaInfo.cuisine_groups.International;
        else list = metaInfo.cuisines;
      }
      list.forEach(function (cuisine) {
        const opt = document.createElement('option');
        opt.value = cuisine;
        opt.textContent = cuisine;
        cuisineFilter.appendChild(opt);
      });
      // keep the previous choice only if it is still in the list
      cuisineFilter.value = list.indexOf(selected) !== -1 ? selected : '';
    }

    MM.api('/api/recipes/meta').then(function (meta) {
      metaInfo = meta;
      fillCuisineOptions(cuisineGroupFilter.value);
      if (params.get('cuisine')) cuisineFilter.value = params.get('cuisine');
      loadRecipes();
    }).catch(function () {
      loadRecipes();
    });

    // 3. Events
    searchInput.addEventListener('input', function () {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(function () {
        currentPage = 1;
        loadRecipes();
      }, 350);
    });

    [dietFilter, categoryFilter, cuisineFilter, difficultyFilter, timeFilter, sortFilter].forEach(function (el) {
      el.addEventListener('change', function () {
        currentPage = 1;
        loadRecipes();
      });
    });

    // changing the cuisine type also narrows the cuisine list
    cuisineGroupFilter.addEventListener('change', function () {
      fillCuisineOptions(cuisineGroupFilter.value);
      currentPage = 1;
      loadRecipes();
    });

    clearBtn.addEventListener('click', function () {
      searchInput.value = '';
      dietFilter.value = '';
      categoryFilter.value = '';
      cuisineGroupFilter.value = '';
      fillCuisineOptions('');
      cuisineFilter.value = '';
      difficultyFilter.value = '';
      timeFilter.value = '';
      sortFilter.value = 'rating';
      currentPage = 1;
      loadRecipes();
    });

    pagination.addEventListener('click', function (event) {
      const link = event.target.closest('button[data-page]');
      if (!link) return;
      currentPage = Number(link.dataset.page);
      loadRecipes();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    // 4. Fetch + render
    async function loadRecipes() {
      const query = new URLSearchParams();
      if (searchInput.value.trim()) query.set('q', searchInput.value.trim());
      if (dietFilter.value) query.set('diet', dietFilter.value);
      if (categoryFilter.value) query.set('category', categoryFilter.value);
      if (cuisineGroupFilter.value) query.set('cuisine_group', cuisineGroupFilter.value);
      if (cuisineFilter.value) query.set('cuisine', cuisineFilter.value);
      if (difficultyFilter.value) query.set('difficulty', difficultyFilter.value);
      if (timeFilter.value) query.set('max_time', timeFilter.value);
      query.set('sort', sortFilter.value);
      query.set('page', currentPage);
      query.set('per_page', 12);

      grid.innerHTML = '<div class="col-12 text-center py-5"><div class="spinner-border text-success"></div></div>';

      try {
        const data = await MM.api('/api/recipes?' + query.toString());

        countEl.textContent = data.total === 0
          ? 'No recipes found'
          : 'Showing ' + data.recipes.length + ' of ' + data.total + ' recipe' + (data.total === 1 ? '' : 's');

        if (!data.recipes.length) {
          grid.innerHTML = '<div class="col-12"><div class="mm-empty">' +
            '<i class="bi bi-emoji-frown"></i><h5>No recipes match your filters</h5>' +
            '<p class="mm-muted">Try a different keyword or clear the filters.</p></div></div>';
          pagination.innerHTML = '';
          return;
        }

        grid.innerHTML = data.recipes.map(MM.recipeCard).join('');
        renderPagination(data);
      } catch (err) {
        grid.innerHTML = '<div class="col-12 text-center text-danger py-5">' + MM.esc(err.message) + '</div>';
      }
    }

    function renderPagination(data) {
      if (data.pages <= 1) {
        pagination.innerHTML = '';
        return;
      }
      let html = '';
      html += '<li class="page-item ' + (data.page === 1 ? 'disabled' : '') + '">' +
              '<button class="page-link" data-page="' + (data.page - 1) + '">&laquo;</button></li>';
      for (let p = 1; p <= data.pages; p++) {
        html += '<li class="page-item ' + (p === data.page ? 'active' : '') + '">' +
                '<button class="page-link" data-page="' + p + '">' + p + '</button></li>';
      }
      html += '<li class="page-item ' + (data.page === data.pages ? 'disabled' : '') + '">' +
              '<button class="page-link" data-page="' + (data.page + 1) + '">&raquo;</button></li>';
      pagination.innerHTML = html;
    }
  }

  /* ---------------------------------------------------------
     RECIPE DETAILS PAGE
     --------------------------------------------------------- */
  function initDetails() {
    const recipeId = detailBox.dataset.recipeId;
    const planModalEl = document.getElementById('planModal');
    const planModal = new bootstrap.Modal(planModalEl);
    let currentRecipe = null;

    loadRecipe();

    async function loadRecipe() {
      try {
        const data = await MM.api('/api/recipes/' + recipeId);
        currentRecipe = data.recipe;
        renderRecipe(currentRecipe);
      } catch (err) {
        detailBox.innerHTML = '<div class="mm-empty"><i class="bi bi-exclamation-circle"></i>' +
          '<h4>Recipe not found</h4><p class="mm-muted">' + MM.esc(err.message) + '</p>' +
          '<a href="/recipes" class="btn mm-btn-primary">Back to recipes</a></div>';
      }
    }

    function renderRecipe(r) {
      const dietClass = r.diet === 'Vegetarian' ? 'mm-tag-veg' : 'mm-tag-nonveg';

      const ingredients = (r.ingredients || []).map(function (ing) {
        const qty = [ing.amount, ing.unit].filter(Boolean).join(' ');
        return '<li><span class="mm-ing-name">' + MM.esc(ing.name) + '</span>' +
               '<span class="mm-ing-qty">' + MM.esc(qty) + '</span></li>';
      }).join('');

      const steps = (r.instructions || []).map(function (step, i) {
        return '<li><span class="mm-step-index">' + (i + 1) + '</span><p>' + MM.esc(step) + '</p></li>';
      }).join('');

      const nutrition = r.nutritional_information || {};
      const nutritionRows = Object.keys(nutrition).map(function (key) {
        const label = key.replace(/_/g, ' ').replace(/\b\w/g, function (c) { return c.toUpperCase(); });
        return '<div class="mm-nutrition-row"><span>' + MM.esc(label) + '</span><strong>' +
               MM.esc(nutrition[key]) + '</strong></div>';
      }).join('');

      detailBox.innerHTML =
        '<div class="row g-4">' +
          '<div class="col-lg-5">' +
            '<div class="mm-detail-img">' +
              '<img src="' + MM.esc(r.image_url) + '" alt="' + MM.esc(r.title) + '" ' +
                   'onerror="this.onerror=null;this.src=\'/static/images/fallback.svg\'">' +
              '<span class="mm-tag ' + dietClass + '">' + MM.esc(r.diet) + '</span>' +
            '</div>' +
            (nutritionRows
              ? '<div class="mm-card mm-nutrition mt-4"><h5><i class="bi bi-clipboard2-pulse"></i> Nutrition per serving</h5>' + nutritionRows + '</div>'
              : '') +
          '</div>' +

          '<div class="col-lg-7">' +
            '<div class="mm-detail-top">' +
              '<span class="mm-eyebrow">' + MM.esc(r.cuisine) + ' · ' + MM.esc(r.category) + '</span>' +
              '<h1 class="mm-detail-title">' + MM.esc(r.title) + '</h1>' +
              '<div class="mm-detail-rating"><i class="bi bi-star-fill"></i> ' + Number(r.rating).toFixed(1) +
                ' <span class="mm-muted">· ' + MM.esc(r.difficulty) + '</span></div>' +
              '<p class="mm-detail-desc">' + MM.esc(r.description) + '</p>' +
            '</div>' +

            '<div class="mm-detail-facts">' +
              '<div class="mm-fact"><i class="bi bi-clock-history"></i><span>Prep time</span><strong>' + r.preparation_time + ' min</strong></div>' +
              '<div class="mm-fact"><i class="bi bi-fire"></i><span>Cook time</span><strong>' + r.cooking_time + ' min</strong></div>' +
              '<div class="mm-fact"><i class="bi bi-people"></i><span>Serves</span><strong>' + r.servings + '</strong></div>' +
              '<div class="mm-fact"><i class="bi bi-speedometer2"></i><span>Difficulty</span><strong>' + MM.esc(r.difficulty) + '</strong></div>' +
              '<div class="mm-fact"><i class="bi bi-stopwatch"></i><span>Total time</span><strong>' + MM.formatTime(r.total_time) + '</strong></div>' +
            '</div>' +

            '<div class="mm-detail-actions">' +
              '<button class="btn mm-btn-heart-lg js-fav-btn" type="button" id="detailFavBtn" data-id="' + r.id + '" ' +
                      'data-favorite="' + (r.is_favorite ? '1' : '0') + '">' +
                '<i class="bi ' + (r.is_favorite ? 'bi-heart-fill' : 'bi-heart') + '"></i> ' +
                '<span id="detailFavText">' + (r.is_favorite ? 'Remove from favorites' : 'Add to favorites') + '</span>' +
              '</button>' +
              '<button class="btn mm-btn-primary" type="button" id="openPlanModalBtn">' +
                '<i class="bi bi-calendar-plus"></i> Add to meal plan</button>' +
            '</div>' +

            '<div class="mm-card mt-4">' +
              '<h5><i class="bi bi-list-check"></i> Ingredients</h5>' +
              '<ul class="mm-ingredient-list">' + ingredients + '</ul>' +
            '</div>' +

            '<div class="mm-card mt-4">' +
              '<h5><i class="bi bi-123"></i> Step by step instructions</h5>' +
              '<ol class="mm-instruction-list">' + steps + '</ol>' +
            '</div>' +
          '</div>' +
        '</div>';

      wireDetailActions(r);
    }

    function wireDetailActions(r) {
      // Keep the favorite button label in sync with the heart icon
      const favBtn = document.getElementById('detailFavBtn');
      const favText = document.getElementById('detailFavText');
      document.addEventListener('mm:favorite-changed', function (event) {
        if (String(event.detail.recipeId) !== String(r.id)) return;
        favText.textContent = event.detail.isFavorite ? 'Remove from favorites' : 'Add to favorites';
      });

      document.getElementById('openPlanModalBtn').addEventListener('click', function () {
        document.getElementById('planModalRecipe').textContent = 'Adding: ' + r.title;
        const dateInput = document.getElementById('planDate');
        if (!dateInput.value) dateInput.value = todayISO();
        document.getElementById('planModalAlert').classList.add('d-none');
        planModal.show();
      });

      document.getElementById('confirmPlanBtn').addEventListener('click', async function () {
        const alertBox = document.getElementById('planModalAlert');
        const mealDate = document.getElementById('planDate').value;
        const mealType = document.getElementById('planMealType').value;
        alertBox.classList.add('d-none');

        if (!mealDate) {
          alertBox.textContent = 'Please choose a day.';
          alertBox.classList.remove('d-none');
          return;
        }

        try {
          await MM.api('/api/meal-plans', {
            method: 'POST',
            body: { recipe_id: r.id, meal_date: mealDate, meal_type: mealType }
          });
          planModal.hide();
          MM.toast(r.title + ' added to ' + mealType + '.');
        } catch (err) {
          if (err.status === 401) {
            planModal.hide();
            MM.toast('Please log in to build a meal plan.', 'warning');
            setTimeout(function () { window.location.href = '/login'; }, 900);
            return;
          }
          alertBox.textContent = err.message;
          alertBox.classList.remove('d-none');
        }
      });
    }

    function todayISO() {
      const d = new Date();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return d.getFullYear() + '-' + m + '-' + day;
    }
  }
})();
