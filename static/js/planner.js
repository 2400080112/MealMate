/* =========================================================
   MealMate - planner.js
   Weekly meal planner: 7 days x 4 meal slots.
   ========================================================= */

(function () {
  const gridEl = document.getElementById('plannerGrid');
  if (!gridEl) return;

  const weekLabel = document.getElementById('weekLabel');
  const weekRange = document.getElementById('weekRange');
  const pickerModalEl = document.getElementById('pickerModal');
  const pickerModal = new bootstrap.Modal(pickerModalEl);
  const pickerTitle = document.getElementById('pickerTitle');
  const pickerSearch = document.getElementById('pickerSearch');
  const pickerResults = document.getElementById('pickerResults');

  let weekStart = new URLSearchParams(window.location.search).get('start') || null;
  let pendingSlot = null; // { date, mealType, planId }
  let searchTimer = null;

  /* ---------- date helpers (local time, no UTC surprises) ---------- */
  function parseISO(text) {
    const parts = String(text).split('-').map(Number);
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }
  function toISO(date) {
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return date.getFullYear() + '-' + m + '-' + d;
  }
  function addDays(date, days) {
    const copy = new Date(date);
    copy.setDate(copy.getDate() + days);
    return copy;
  }
  function prettyDate(date) {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return date.getDate() + ' ' + months[date.getMonth()];
  }

  /* ---------- week navigation ---------- */
  document.getElementById('prevWeekBtn').addEventListener('click', function () {
    if (!weekStart) return;
    loadWeek(toISO(addDays(parseISO(weekStart), -7)));
  });
  document.getElementById('nextWeekBtn').addEventListener('click', function () {
    if (!weekStart) return;
    loadWeek(toISO(addDays(parseISO(weekStart), 7)));
  });
  document.getElementById('todayBtn').addEventListener('click', function () {
    loadWeek(null);
  });

  /* ---------- load + render the week ---------- */
  async function loadWeek(start) {
    gridEl.innerHTML = '<div class="text-center py-5"><div class="spinner-border text-success"></div></div>';
    try {
      const url = '/api/meal-plans/week' + (start ? '?start=' + encodeURIComponent(start) : '');
      const data = await MM.api(url);
      weekStart = data.start;
      renderWeek(data);
    } catch (err) {
      if (err.status === 401) {
        window.location.href = '/login';
        return;
      }
      gridEl.innerHTML = '<div class="text-center text-danger py-4">' + MM.esc(err.message) + '</div>';
    }
  }

  function renderWeek(data) {
    const startDate = parseISO(data.start);
    const endDate = parseISO(data.end);
    weekLabel.textContent = 'Week of ' + prettyDate(startDate);
    weekRange.textContent = prettyDate(startDate) + ' – ' + prettyDate(endDate) + ' ' + endDate.getFullYear();

    gridEl.innerHTML = data.days.map(function (day) {
      const slots = data.meal_types.map(function (type) {
        return slotHtml(day, type);
      }).join('');
      return '<div class="mm-day ' + (day.is_today ? 'is-today' : '') + '">' +
        '<div class="mm-day-head">' +
          '<h5>' + day.day_name + '</h5>' +
          '<span>' + day.short_date + (day.is_today ? ' · Today' : '') + '</span>' +
        '</div>' +
        '<div class="mm-day-meals">' + slots + '</div>' +
      '</div>';
    }).join('');
  }

  function slotHtml(day, type) {
    const plan = day.meals[type];
    const label = '<span class="mm-slot-label">' + type + '</span>';

    if (plan && plan.recipe) {
      const r = plan.recipe;
      return '<div class="mm-slot mm-slot-filled">' +
        label +
        '<div class="mm-slot-body">' +
          '<img src="' + MM.esc(r.image_url) + '" alt="' + MM.esc(r.title) + '" ' +
               'onerror="this.onerror=null;this.src=\'/static/images/fallback.svg\'">' +
          '<div class="mm-slot-text">' +
            '<a class="mm-slot-title" href="/recipes/' + r.id + '">' + MM.esc(r.title) + '</a>' +
            '<span class="mm-slot-meta">' + MM.formatTime(r.total_time) + ' · ' + MM.esc(r.difficulty) + '</span>' +
          '</div>' +
        '</div>' +
        '<div class="mm-slot-actions">' +
          '<button class="mm-icon-btn js-edit-meal" type="button" title="Change recipe" ' +
                  'data-plan="' + plan.id + '" data-date="' + day.date + '" data-type="' + type + '">' +
            '<i class="bi bi-pencil-square"></i></button>' +
          '<button class="mm-icon-btn mm-icon-danger js-remove-meal" type="button" title="Remove meal" ' +
                  'data-plan="' + plan.id + '" data-title="' + MM.esc(r.title) + '">' +
            '<i class="bi bi-trash3"></i></button>' +
        '</div>' +
      '</div>';
    }

    return '<div class="mm-slot mm-slot-empty">' +
      label +
      '<button class="mm-add-btn js-add-meal" type="button" data-date="' + day.date + '" data-type="' + type + '">' +
        '<i class="bi bi-plus-lg"></i> Add meal' +
      '</button>' +
    '</div>';
  }

  /* ---------- slot actions ---------- */
  gridEl.addEventListener('click', async function (event) {
    const addBtn = event.target.closest('.js-add-meal');
    if (addBtn) {
      openPicker({ date: addBtn.dataset.date, mealType: addBtn.dataset.type, planId: null });
      return;
    }

    const editBtn = event.target.closest('.js-edit-meal');
    if (editBtn) {
      openPicker({ date: editBtn.dataset.date, mealType: editBtn.dataset.type, planId: editBtn.dataset.plan });
      return;
    }

    const removeBtn = event.target.closest('.js-remove-meal');
    if (removeBtn) {
      if (!confirm('Remove "' + removeBtn.dataset.title + '" from this meal?')) return;
      try {
        await MM.api('/api/meal-plans/' + removeBtn.dataset.plan, { method: 'DELETE' });
        MM.toast('Meal removed.');
        loadWeek(weekStart);
      } catch (err) {
        MM.toast(err.message, 'error');
      }
    }
  });

  /* ---------- recipe picker modal ---------- */
  function openPicker(slot) {
    pendingSlot = slot;
    pickerTitle.textContent = (slot.planId ? 'Change ' : 'Add ') + slot.mealType + ' · ' + slot.date;
    pickerSearch.value = '';
    pickerModal.show();
    loadPicker('');
  }

  pickerSearch.addEventListener('input', function () {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(function () { loadPicker(pickerSearch.value.trim()); }, 300);
  });

  async function loadPicker(query) {
    pickerResults.innerHTML = '<div class="text-center py-4"><div class="spinner-border spinner-border-sm text-success"></div></div>';
    try {
      const url = '/api/recipes?per_page=30' + (query ? '&q=' + encodeURIComponent(query) : '');
      const data = await MM.api(url);

      if (!data.recipes.length) {
        pickerResults.innerHTML = '<p class="text-center mm-muted py-4 mb-0">No recipes found for "' + MM.esc(query) + '".</p>';
        return;
      }

      pickerResults.innerHTML = data.recipes.map(function (r) {
        return '<button type="button" class="mm-picker-item js-pick-recipe" data-id="' + r.id + '">' +
          '<img src="' + MM.esc(r.image_url) + '" alt="' + MM.esc(r.title) + '" ' +
               'onerror="this.onerror=null;this.src=\'/static/images/fallback.svg\'">' +
          '<span class="mm-picker-text">' +
            '<strong>' + MM.esc(r.title) + '</strong>' +
            '<small>' + MM.esc(r.cuisine) + ' · ' + MM.esc(r.category) + ' · ' + MM.formatTime(r.total_time) + '</small>' +
          '</span>' +
          '<i class="bi bi-plus-circle"></i>' +
        '</button>';
      }).join('');
    } catch (err) {
      pickerResults.innerHTML = '<p class="text-center text-danger py-4 mb-0">' + MM.esc(err.message) + '</p>';
    }
  }

  pickerResults.addEventListener('click', async function (event) {
    const btn = event.target.closest('.js-pick-recipe');
    if (!btn || !pendingSlot) return;

    const recipeId = Number(btn.dataset.id);
    try {
      if (pendingSlot.planId) {
        await MM.api('/api/meal-plans/' + pendingSlot.planId, {
          method: 'PUT',
          body: { recipe_id: recipeId }
        });
        MM.toast('Meal updated.');
      } else {
        await MM.api('/api/meal-plans', {
          method: 'POST',
          body: { recipe_id: recipeId, meal_date: pendingSlot.date, meal_type: pendingSlot.mealType }
        });
        MM.toast('Meal added to your plan.');
      }
      pickerModal.hide();
      loadWeek(weekStart);
    } catch (err) {
      MM.toast(err.message, 'error');
    }
  });

  /* ---------- start ---------- */
  loadWeek(weekStart);
})();
