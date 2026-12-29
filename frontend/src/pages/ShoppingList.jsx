import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api.js'
import { useToast } from '../toast.jsx'
import Spinner from '../components/Spinner.jsx'

export default function ShoppingList() {
  const toast = useToast()

  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [newName, setNewName] = useState('')
  const [newQty, setNewQty] = useState('')

  const loadList = async () => {
    try {
      const data = await api('/api/shopping-list')
      setItems(data.items)
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadList()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const generate = async () => {
    setBusy(true)
    try {
      const data = await api('/api/shopping-list', { method: 'POST', body: {} })
      setItems(data.items)
      toast(data.message || 'Shopping list generated.')
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  const clearList = async () => {
    if (!window.confirm('Clear every item from your shopping list?')) return
    setBusy(true)
    try {
      const data = await api('/api/shopping-list', { method: 'DELETE' })
      setItems([])
      toast(data.message || 'Shopping list cleared.')
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  const toggleItem = async (item) => {
    const next = !item.is_purchased
    setItems((list) => list.map((i) => (i.id === item.id ? { ...i, is_purchased: next } : i)))
    try {
      await api('/api/shopping-list/' + item.id, { method: 'PUT', body: { is_purchased: next } })
    } catch (err) {
      setItems((list) => list.map((i) => (i.id === item.id ? { ...i, is_purchased: !next } : i)))
      toast(err.message, 'error')
    }
  }

  const removeItem = async (item) => {
    try {
      await api('/api/shopping-list/' + item.id, { method: 'DELETE' })
      setItems((list) => list.filter((i) => i.id !== item.id))
      toast('Item removed.')
    } catch (err) {
      toast(err.message, 'error')
    }
  }

  const addItem = async (e) => {
    e.preventDefault()
    const name = newName.trim()
    if (!name) {
      toast('Please enter an ingredient name.', 'warning')
      return
    }
    try {
      await api('/api/shopping-list', {
        method: 'POST',
        body: { ingredient_name: name, quantity: newQty.trim() },
      })
      setNewName('')
      setNewQty('')
      toast('Item added to your list.')
      loadList()
    } catch (err) {
      toast(err.message, 'error')
    }
  }

  const itemRow = (item) => (
    <div className={'mm-shopping-item' + (item.is_purchased ? ' is-done' : '')} key={item.id}>
      <label className="mm-check">
        <input type="checkbox" checked={item.is_purchased} onChange={() => toggleItem(item)} />
        <span className="mm-check-box"><i className="bi bi-check-lg"></i></span>
      </label>
      <div className="mm-shopping-info">
        <span className="mm-shopping-name">{item.ingredient_name}</span>
        <span className="mm-shopping-qty">{item.quantity || '—'}</span>
      </div>
      <button className="mm-icon-btn mm-icon-danger" type="button" title="Remove item" onClick={() => removeItem(item)}>
        <i className="bi bi-trash3"></i>
      </button>
    </div>
  )

  const toBuy = items.filter((i) => !i.is_purchased)
  const bought = items.filter((i) => i.is_purchased)
  const total = items.length
  const pct = total ? Math.round((bought.length / total) * 100) : 0

  return (
    <>
      <section className="mm-page-head">
        <div className="container">
          <h1>Grocery shopping list</h1>
          <p>Generate a combined list from your weekly meal plan, then tick items off as you shop.</p>
        </div>
      </section>

      <section className="container mm-section pt-4">
        <div className="row g-4">
          <div className="col-lg-8">
            <div className="mm-card">
              <div className="mm-card-head">
                <h5 className="mb-0"><i className="bi bi-basket2"></i> My list</h5>
                <div className="d-flex gap-2 flex-wrap">
                  <button className="btn btn-sm mm-btn-primary" type="button" onClick={generate} disabled={busy}>
                    <i className="bi bi-arrow-repeat"></i> Generate from meal plan
                  </button>
                  <button
                    className="btn btn-sm mm-btn-outline-danger"
                    type="button"
                    onClick={clearList}
                    disabled={busy || items.length === 0}
                  >
                    <i className="bi bi-trash3"></i> Clear list
                  </button>
                </div>
              </div>

              {total > 0 && (
                <div className="mm-progress-wrap">
                  <div className="d-flex justify-content-between small mm-muted mb-1">
                    <span>{bought.length} of {total} items purchased</span>
                    <span>{pct}%</span>
                  </div>
                  <div className="progress mm-progress">
                    <div className="progress-bar" role="progressbar" style={{ width: pct + '%' }}></div>
                  </div>
                </div>
              )}

              {loading ? (
                <Spinner text="Loading your list..." />
              ) : total === 0 ? (
                <div className="mm-empty">
                  <i className="bi bi-basket"></i>
                  <h5>Your shopping list is empty</h5>
                  <p className="mm-muted">Plan some meals, then press "Generate from meal plan".</p>
                  <Link to="/meal-planner" className="btn mm-btn-primary">Open meal planner</Link>
                </div>
              ) : (
                <>
                  <div className="mm-shop-section">
                    <h6 className="mm-shop-heading">
                      <i className="bi bi-cart3"></i> To buy <span className="mm-count">{toBuy.length}</span>
                    </h6>
                    {toBuy.length > 0 ? (
                      <div className="mm-shopping-list">{toBuy.map(itemRow)}</div>
                    ) : (
                      <p className="mm-muted small mb-0">Everything on your list is purchased.</p>
                    )}
                  </div>

                  {bought.length > 0 && (
                    <div className="mm-shop-section">
                      <h6 className="mm-shop-heading">
                        <i className="bi bi-check2-circle"></i> Purchased{' '}
                        <span className="mm-count">{bought.length}</span>
                      </h6>
                      <div className="mm-shopping-list">{bought.map(itemRow)}</div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>

          <div className="col-lg-4">
            <div className="mm-card">
              <h5><i className="bi bi-plus-circle"></i> Add an item</h5>
              <p className="mm-muted small">Add anything extra you need to buy.</p>
              <form onSubmit={addItem}>
                <div className="mb-3">
                  <label className="form-label" htmlFor="itemName">Ingredient</label>
                  <input
                    type="text"
                    id="itemName"
                    className="form-control mm-input"
                    placeholder="e.g. Basmati rice"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                  />
                </div>
                <div className="mb-3">
                  <label className="form-label" htmlFor="itemQty">Quantity</label>
                  <input
                    type="text"
                    id="itemQty"
                    className="form-control mm-input"
                    placeholder="e.g. 2 kg"
                    value={newQty}
                    onChange={(e) => setNewQty(e.target.value)}
                  />
                </div>
                <button type="submit" className="btn mm-btn-primary w-100">Add to list</button>
              </form>
            </div>

            <div className="mm-card mt-4">
              <h6><i className="bi bi-info-circle"></i> How the list is built</h6>
              <ul className="mm-tips">
                <li>Every recipe in your meal plan is read.</li>
                <li>Same ingredients with the same unit are added together (2 cups + 1 cup = 3 cups).</li>
                <li>Different units stay separate (2 tsp and 100 g are never mixed).</li>
                <li>Already purchased items keep their tick when you refresh the list.</li>
              </ul>
            </div>
          </div>
        </div>
      </section>
    </>
  )
}
