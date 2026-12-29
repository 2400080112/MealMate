/* =========================================================
   MealMate - main.js
   Shared helpers used by every page.
   ========================================================= */

const MM = {
  /* Small wrapper around fetch() that always returns parsed JSON
     and throws a readable Error when the response is not OK. */
  async api(url, options) {
    options = options || {};
    const opts = {
      method: options.method || 'GET',
      credentials: 'same-origin',
      headers: { Accept: 'application/json' }
    };
    if (options.body !== undefined) {
      opts.headers['Content-Type'] = 'application/json';
      opts.body = typeof options.body === 'string' ? options.body : JSON.stringify(options.body);
    }

    const res = await fetch(url, opts);
    let data = null;
    try {
      data = await res.json();
    } catch (e) {
      data = null;
    }

    if (!res.ok) {
      const err = new Error((data && data.error) || 'Something went wrong (HTTP ' + res.status + ')');
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  },

  /* Escape text before putting it inside HTML. */
  esc(value) {
    return String(value === null || value === undefined ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  },

  /* Bootstrap toast notification. type: success | error | warning */
  toast(message, type) {
    const box = document.getElementById('toastBox');
    if (!box) {
      alert(message);
      return;
    }
    const tone = type === 'error' ? 'danger' : (type === 'warning' ? 'warning' : 'success');
    const icon = type === 'error' ? 'bi-x-circle-fill'
      : (type === 'warning' ? 'bi-exclamation-triangle-fill' : 'bi-check-circle-fill');

    const el = document.createElement('div');
    el.className = 'toast mm-toast align-items-center text-bg-' + tone + ' border-0';
    el.setAttribute('role', 'alert');
    el.innerHTML =
      '<div class="d-flex">' +
        '<div class="toast-body"><i class="bi ' + icon + '"></i> ' + MM.esc(message) + '</div>' +
        '<button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Close"></button>' +
      '</div>';
    box.appendChild(el);
    const toast = new bootstrap.Toast(el, { delay: 3200 });
    toast.show();
    el.addEventListener('hidden.bs.toast', function () { el.remove(); });
  },

  /* Format minutes: 0 -> "0 min", 95 -> "1 h 35 min" */
  formatTime(minutes) {
    minutes = Number(minutes) || 0;
    if (minutes < 60) return minutes + ' min';
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return m ? h + ' h ' + m + ' min' : h + ' h';
  },

  /* One recipe card (used on home, discovery, favorites and dashboard). */
  recipeCard(r) {
    const isFav = r.is_favorite ? '1' : '0';
    const heart = r.is_favorite ? 'bi-heart-fill' : 'bi-heart';
    const dietClass = r.diet === 'Vegetarian' ? 'mm-tag-veg' : 'mm-tag-nonveg';
    const dietShort = r.diet === 'Vegetarian' ? 'Veg' : 'Non-veg';

    return '' +
      '<div class="col">' +
        '<article class="mm-recipe-card">' +
          '<a class="mm-card-img" href="/recipes/' + r.id + '">' +
            '<img src="' + MM.esc(r.image_url) + '" alt="' + MM.esc(r.title) + '" loading="lazy" ' +
                 'onerror="this.onerror=null;this.src=\'/static/images/fallback.svg\'">' +
            '<span class="mm-tag ' + dietClass + '">' + dietShort + '</span>' +
            '<span class="mm-tag mm-tag-time"><i class="bi bi-clock"></i> ' + MM.formatTime(r.total_time) + '</span>' +
          '</a>' +
          '<div class="mm-card-body">' +
            '<div class="mm-card-title-row">' +
              '<h5 class="mm-recipe-title"><a href="/recipes/' + r.id + '">' + MM.esc(r.title) + '</a></h5>' +
              '<span class="mm-rating"><i class="bi bi-star-fill"></i> ' + Number(r.rating).toFixed(1) + '</span>' +
            '</div>' +
            '<p class="mm-recipe-desc">' + MM.esc(r.description) + '</p>' +
            '<div class="mm-recipe-meta">' +
              '<span><i class="bi bi-globe-asia-australia"></i> ' + MM.esc(r.cuisine) + '</span>' +
              '<span><i class="bi bi-egg-fried"></i> ' + MM.esc(r.category) + '</span>' +
              '<span><i class="bi bi-speedometer2"></i> ' + MM.esc(r.difficulty) + '</span>' +
            '</div>' +
            '<div class="mm-recipe-times">' +
              '<span><i class="bi bi-hourglass-split"></i> Prep ' + MM.formatTime(r.preparation_time) + '</span>' +
              '<span><i class="bi bi-fire"></i> Cook ' + MM.formatTime(r.cooking_time) + '</span>' +
            '</div>' +
            '<div class="mm-card-actions">' +
              '<a class="btn btn-sm mm-btn-primary flex-grow-1" href="/recipes/' + r.id + '">View recipe</a>' +
              '<button class="btn btn-sm mm-btn-heart js-fav-btn" type="button" data-id="' + r.id + '" ' +
                      'data-favorite="' + isFav + '" aria-label="Toggle favorite">' +
                '<i class="bi ' + heart + '"></i>' +
              '</button>' +
            '</div>' +
          '</div>' +
        '</article>' +
      '</div>';
  },

  /* Add / remove a favorite. Redirects to login when not signed in. */
  async toggleFavorite(recipeId, btn) {
    const isFav = btn.dataset.favorite === '1';
    const icon = btn.querySelector('i');
    btn.disabled = true;

    try {
      if (isFav) {
        await MM.api('/api/favorites/' + recipeId, { method: 'DELETE' });
        btn.dataset.favorite = '0';
        if (icon) icon.className = 'bi bi-heart';
        MM.toast('Removed from favorites.');
      } else {
        await MM.api('/api/favorites/' + recipeId, { method: 'POST' });
        btn.dataset.favorite = '1';
        if (icon) icon.className = 'bi bi-heart-fill';
        MM.toast('Added to favorites.');
      }
      document.dispatchEvent(new CustomEvent('mm:favorite-changed', {
        detail: { recipeId: recipeId, isFavorite: btn.dataset.favorite === '1' }
      }));
    } catch (err) {
      if (err.status === 401) {
        MM.toast('Please log in to save favorites.', 'warning');
        setTimeout(function () { window.location.href = '/login'; }, 900);
      } else {
        MM.toast(err.message, 'error');
      }
    } finally {
      btn.disabled = false;
    }
  }
};

window.MM = MM;

/* ---------------------------------------------------------
   Global event listeners
   --------------------------------------------------------- */
document.addEventListener('click', function (event) {
  const favBtn = event.target.closest('.js-fav-btn');
  if (favBtn) {
    event.preventDefault();
    MM.toggleFavorite(favBtn.dataset.id, favBtn);
  }
});

document.addEventListener('DOMContentLoaded', function () {
  const logoutBtn = document.getElementById('logoutBtn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', async function () {
      try {
        await MM.api('/api/logout', { method: 'POST' });
      } catch (e) { /* ignore */ }
      window.location.href = '/';
    });
  }
});
