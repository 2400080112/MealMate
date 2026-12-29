import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api, formatTime, IMG_FALLBACK } from '../api.js'
import { useAuth } from '../auth.jsx'
import { useToast } from '../toast.jsx'
import Spinner from '../components/Spinner.jsx'

/* "Smart Kitchen" - type the ingredients you have at home and MealMate ranks
   every recipe by how much of it you can already cook. */
export default function SmartKitchen() {
  const toast = useToast()
  const { user } = useAuth()

  const [text, setText] = useState('')
  const [results, setResults] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [adding, setAdding] = useState(null)

  const search = async (e) => {
    e.preventDefault()
    if (!text.trim()) {
      setError('Type at least one ingredient, for example: onion, tomato, rice')
      return
    }
    setLoading(true)
    setError('')
    try {
      const data = await api('/api/pantry/match', { method: 'POST', body: { ingredients: text } })
      setResults(data)
      if (data.total === 0) setError('No recipe uses those ingredients. Try onion, tomato, rice or paneer.')
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const addMissing = async (recipe) => {
    if (!user) {
      toast('Please log in to save ingredients to your shopping list.', 'warning')
      return
    }
    setAdding(recipe.id)
    try {
      const data = await api('/api/shopping-list/recipe/' + recipe.id, {
        method: 'POST',
        body: { only: recipe.missing.map((m) => m.name) },
      })
      toast(data.message)
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setAdding(null)
    }
  }

  return (
    <>
      <section className="mm-page-head">
        <div className="container">
          <h1>Smart Kitchen</h1>
          <p>
            Tell MealMate what is in your kitchen and it finds the recipes you can cook right now —
            then adds only the missing ingredients to your shopping list.
          </p>
        </div>
      </section>

      <section className="container mm-section pt-4">
        <div className="mm-card">
          <h5><i className="bi bi-magic"></i> Cook from what you have</h5>
          <p className="mm-muted small mb-3">
            Type the ingredients you have, separated by commas. Matching is case-insensitive and
            works on part of a name ("onion" also matches "red onion").
          </p>
          <form onSubmit={search} className="row g-2 align-items-end">
            <div className="col-lg-9">
              <label className="form-label" htmlFor="pantryInput">Your ingredients</label>
              <input
                id="pantryInput"
                type="text"
                className="form-control mm-input"
                placeholder="e.g. onion, tomato, rice, paneer, curd"
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
            </div>
            <div className="col-lg-3">
              <button type="submit" className="btn mm-btn-primary w-100" disabled={loading}>
                <i className="bi bi-stars"></i> {loading ? 'Matching...' : 'Find recipes'}
              </button>
            </div>
          </form>
          <div className="mm-hero-tags mt-3">
            <span>Try:</span>
            <button type="button" className="mm-chip-btn" onClick={() => setText('onion, tomato, rice')}>
              onion, tomato, rice
            </button>
            <button type="button" className="mm-chip-btn" onClick={() => setText('paneer, cream, tomato')}>
              paneer, cream, tomato
            </button>
            <button type="button" className="mm-chip-btn" onClick={() => setText('chicken, onion, curd')}>
              chicken, onion, curd
            </button>
          </div>
          {error && <div className="alert alert-warning mt-3 mb-0">{error}</div>}
        </div>

        {loading && <Spinner text="Looking through 28 recipes..." />}

        {results && results.total > 0 && !loading && (
          <>
            <p className="mm-muted mt-4 mb-2">
              <strong>{results.total}</strong> recipe{results.total === 1 ? '' : 's'} use your ingredients —
              best matches first. Your pantry: {results.pantry.join(', ')}.
            </p>

            <div className="row row-cols-1 row-cols-md-2 row-cols-xl-3 g-4">
              {results.recipes.map((recipe) => (
                <div className="col" key={recipe.id}>
                  <article className="mm-recipe-card mm-match-card">
                    <Link className="mm-card-img" to={'/recipes/' + recipe.id}>
                      <img
                        src={recipe.image_url || IMG_FALLBACK}
                        alt={recipe.title}
                        onError={(e) => {
                          e.currentTarget.onerror = null
                          e.currentTarget.src = IMG_FALLBACK
                        }}
                      />
                      <span className="mm-tag mm-tag-match">{recipe.match_percent}% match</span>
                    </Link>

                    <div className="mm-card-body">
                      <div className="mm-card-title-row">
                        <h5 className="mm-recipe-title">
                          <Link to={'/recipes/' + recipe.id}>{recipe.title}</Link>
                        </h5>
                        <span className="mm-rating">
                          <i className="bi bi-star-fill"></i> {Number(recipe.rating).toFixed(1)}
                        </span>
                      </div>

                      <div className="progress mm-progress mm-match-bar">
                        <div className="progress-bar" style={{ width: recipe.match_percent + '%' }}></div>
                      </div>

                      <p className="mm-match-line">
                        <i className="bi bi-check2-circle"></i> You have:{' '}
                        <strong>{recipe.matched.join(', ')}</strong>
                      </p>

                      {recipe.missing.length > 0 ? (
                        <p className="mm-match-line mm-match-missing">
                          <i className="bi bi-cart-plus"></i> Missing {recipe.missing.length}:{' '}
                          {recipe.missing.map((m) => m.name).join(', ')}
                        </p>
                      ) : (
                        <p className="mm-match-line">
                          <i className="bi bi-trophy"></i> You have everything for this recipe!
                        </p>
                      )}

                      <div className="mm-card-actions mt-2">
                        <Link className="btn btn-sm mm-btn-primary flex-grow-1" to={'/recipes/' + recipe.id}>
                          View recipe
                        </Link>
                        {recipe.missing.length > 0 && (
                          <button
                            className="btn btn-sm mm-btn-outline"
                            type="button"
                            onClick={() => addMissing(recipe)}
                            disabled={adding === recipe.id}
                          >
                            <i className="bi bi-basket"></i> Add missing
                          </button>
                        )}
                      </div>
                      <span className="mm-muted small mt-1">
                        {formatTime(recipe.total_time)} · {recipe.difficulty} · {recipe.cuisine}
                      </span>
                    </div>
                  </article>
                </div>
              ))}
            </div>
          </>
        )}

        {/* the other two smart features */}
        <div className="row g-4 mt-4">
          <div className="col-md-6">
            <div className="mm-card h-100">
              <h5><i className="bi bi-stars"></i> Auto-plan my week</h5>
              <p className="mm-muted small mb-3">
                Let MealMate fill all 28 slots of your week: it respects your diet and time limit,
                prefers breakfast recipes for breakfast, and avoids repeating a dish.
              </p>
              <Link to="/meal-planner" className="btn mm-btn-primary">
                <i className="bi bi-calendar2-week"></i> Open the planner
              </Link>
            </div>
          </div>
          <div className="col-md-6">
            <div className="mm-card h-100">
              <h5><i className="bi bi-activity"></i> Weekly nutrition</h5>
              <p className="mm-muted small mb-3">
                Calories, protein, carbs and fat are added up for every day of your plan, so you can
                see how balanced the week is.
              </p>
              <Link to="/dashboard" className="btn mm-btn-outline">
                <i className="bi bi-graph-up"></i> See my nutrition
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  )
}
