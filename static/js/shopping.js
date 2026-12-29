/* =========================================================
   MealMate - shopping.js
   Shopping list page: generate, tick, add, remove.
   ========================================================= */

(function () {
  const listEl = document.getElementById('shoppingList');
  if (!listEl) return;

  const emptyEl = document.getElementById('shoppingEmpty');
  const progressWrap = document.getElementById('progressWrap');
  const progressText = document.getElementById('progressText');
  const progressPercent = document.getElementById('progressPercent');
  const progressBar = document.getElementById('progressBar');
  const generateBtn = document.getElementById('generateBtn');
  const clearBtn = document.getElementById('clearListBtn');
  const addForm = document.getElementById('addItemForm');

  loadList();

  /* ---------- load + render ---------- */
  async function loadList() {
    try {
      const data = await MM.api('/api/shopping-list');
      render(data);
    } catch (err) {
      if (err.status === 401) {
        window.location.href = '/login';
        return;
      }
      MM.toast(err.message, 'error');
    }
  }

  function itemHtml(item) {
    return '<div class="mm-shopping-item ' + (item.is_purchased ? 'is-done' : '') + '">' +
      '<label class="mm-check">' +
        '<input type="checkbox" class="js-toggle-item" data-id="' + item.id + '" ' +
               (item.is_purchased ? 'checked' : '') + '>' +
        '<span class="mm-check-box"><i class="bi bi-check-lg"></i></span>' +
      '</label>' +
      '<div class="mm-shopping-info">' +
        '<span class="mm-shopping-name">' + MM.esc(item.ingredient_name) + '</span>' +
        '<span class="mm-shopping-qty">' + MM.esc(item.quantity || '—') + '</span>' +
      '</div>' +
      '<button class="mm-icon-btn mm-icon-danger js-del-item" type="button" data-id="' + item.id + '" title="Remove item">' +
        '<i class="bi bi-trash3"></i>' +
      '</button>' +
    '</div>';
  }

  function render(data) {
    const items = data.items || [];

    if (!items.length) {
      listEl.innerHTML = '';
      emptyEl.classList.remove('d-none');
      progressWrap.classList.add('d-none');
      if (clearBtn) clearBtn.disabled = true;
      return;
    }

    emptyEl.classList.add('d-none');
    progressWrap.classList.remove('d-none');
    if (clearBtn) clearBtn.disabled = false;

    // Remaining items and purchased items are shown in two separate groups
    const toBuy = items.filter(function (i) { return !i.is_purchased; });
    const bought = items.filter(function (i) { return i.is_purchased; });

    let html = '<div class="mm-shop-section">' +
      '<h6 class="mm-shop-heading"><i class="bi bi-cart3"></i> To buy ' +
        '<span class="mm-count">' + toBuy.length + '</span></h6>' +
      (toBuy.length
        ? '<div class="mm-shopping-list">' + toBuy.map(itemHtml).join('') + '</div>'
        : '<p class="mm-muted small mb-0">Everything on your list is purchased.</p>') +
    '</div>';

    if (bought.length) {
      html += '<div class="mm-shop-section">' +
        '<h6 class="mm-shop-heading"><i class="bi bi-check2-circle"></i> Purchased ' +
          '<span class="mm-count">' + bought.length + '</span></h6>' +
        '<div class="mm-shopping-list">' + bought.map(itemHtml).join('') + '</div>' +
      '</div>';
    }

    listEl.innerHTML = html;

    const total = items.length;
    const purchased = bought.length;
    const pct = total ? Math.round((purchased / total) * 100) : 0;

    progressText.textContent = purchased + ' of ' + total + ' items purchased';
    progressPercent.textContent = pct + '%';
    progressBar.style.width = pct + '%';
  }

  /* ---------- clear the whole list ---------- */
  if (clearBtn) {
    clearBtn.addEventListener('click', async function () {
      if (!confirm('Clear every item from your shopping list?')) return;
      clearBtn.disabled = true;
      try {
        const data = await MM.api('/api/shopping-list', { method: 'DELETE' });
        MM.toast(data.message || 'Shopping list cleared.');
        loadList();
      } catch (err) {
        MM.toast(err.message, 'error');
        clearBtn.disabled = false;
      }
    });
  }

  /* ---------- tick / untick ---------- */
  listEl.addEventListener('change', async function (event) {
    const checkbox = event.target.closest('.js-toggle-item');
    if (!checkbox) return;

    const isPurchased = checkbox.checked;
    try {
      await MM.api('/api/shopping-list/' + checkbox.dataset.id, {
        method: 'PUT',
        body: { is_purchased: isPurchased }
      });
      checkbox.closest('.mm-shopping-item').classList.toggle('is-done', isPurchased);
      loadList();
    } catch (err) {
      checkbox.checked = !isPurchased;
      MM.toast(err.message, 'error');
    }
  });

  /* ---------- remove an item ---------- */
  listEl.addEventListener('click', async function (event) {
    const btn = event.target.closest('.js-del-item');
    if (!btn) return;

    try {
      await MM.api('/api/shopping-list/' + btn.dataset.id, { method: 'DELETE' });
      MM.toast('Item removed.');
      loadList();
    } catch (err) {
      MM.toast(err.message, 'error');
    }
  });

  /* ---------- generate from meal plan ---------- */
  generateBtn.addEventListener('click', async function () {
    generateBtn.disabled = true;
    const original = generateBtn.innerHTML;
    generateBtn.innerHTML = '<span class="spinner-border spinner-border-sm"></span> Generating...';

    try {
      const data = await MM.api('/api/shopping-list', { method: 'POST', body: {} });
      MM.toast(data.message || 'Shopping list generated.');
      render(data);
    } catch (err) {
      MM.toast(err.message, 'error');
    } finally {
      generateBtn.disabled = false;
      generateBtn.innerHTML = original;
    }
  });

  /* ---------- add a manual item ---------- */
  addForm.addEventListener('submit', async function (event) {
    event.preventDefault();
    const nameInput = document.getElementById('itemName');
    const qtyInput = document.getElementById('itemQty');
    const name = nameInput.value.trim();

    if (!name) {
      MM.toast('Please enter an ingredient name.', 'warning');
      return;
    }

    try {
      await MM.api('/api/shopping-list', {
        method: 'POST',
        body: { ingredient_name: name, quantity: qtyInput.value.trim() }
      });
      nameInput.value = '';
      qtyInput.value = '';
      MM.toast('Item added to your list.');
      loadList();
    } catch (err) {
      MM.toast(err.message, 'error');
    }
  });
})();
