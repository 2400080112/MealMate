/* =========================================================
   MealMate - favorites.js
   Favorites page: list saved recipes and allow removal.
   ========================================================= */

(function () {
  const grid = document.getElementById('favoritesGrid');
  const empty = document.getElementById('favoritesEmpty');
  const countEl = document.getElementById('favCount');

  if (!grid) return;

  loadFavorites();

  // When a heart is clicked on this page, the card is removed from the grid
  document.addEventListener('mm:favorite-changed', function (event) {
    if (!event.detail.isFavorite) {
      const btn = grid.querySelector('.js-fav-btn[data-id="' + event.detail.recipeId + '"]');
      if (btn) {
        const col = btn.closest('.col');
        if (col) col.remove();
        updateCount();
      }
    }
  });

  async function loadFavorites() {
    grid.innerHTML = '<div class="col-12 text-center py-5"><div class="spinner-border text-success"></div></div>';
    try {
      const data = await MM.api('/api/favorites');
      if (!data.favorites.length) {
        grid.innerHTML = '';
        empty.classList.remove('d-none');
        countEl.textContent = 'No saved recipes yet';
        return;
      }
      empty.classList.add('d-none');
      grid.innerHTML = data.favorites.map(MM.recipeCard).join('');
      updateCount();
    } catch (err) {
      if (err.status === 401) {
        window.location.href = '/login';
        return;
      }
      grid.innerHTML = '<div class="col-12 text-center text-danger py-4">' + MM.esc(err.message) + '</div>';
    }
  }

  function updateCount() {
    const cards = grid.querySelectorAll('.mm-recipe-card').length;
    countEl.textContent = cards + ' saved recipe' + (cards === 1 ? '' : 's');
    if (cards === 0) {
      empty.classList.remove('d-none');
    }
  }
})();
