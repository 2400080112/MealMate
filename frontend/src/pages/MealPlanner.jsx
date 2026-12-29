import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { addDays, api, formatTime, IMG_FALLBACK, parseISO, prettyDate, toISO } from '../api.js'
import { useToast } from '../toast.jsx'
import Modal from '../components/Modal.jsx'
import Spinner from '../components/Spinner.jsx'

export default function MealPlanner() {
  const toast = useToast()

  const [weekStart, setWeekStart] = useState(null)
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // recipe picker
  const [slot, setSlot] = useState(null) // { date, mealType, planId }
  const [search, setSearch] = useState('')
  const [results, setResults] = useState([])
  const [pickerLoading, setPickerLoading] = useState(false)

  // smart auto-plan dialog
  const [autoOpen, setAutoOpen] = useState(false)
  const [autoDiet, setAutoDiet] = useState('')
  const [autoMaxTime, setAutoMaxTime] = useState('')
  const [autoReplace, setAutoReplace] = useState(false)
  const [autoBusy, setAutoBusy] = useState(false)

  // calories per day (from /api/nutrition/week)
  const [nutrition, setNutrition] = useState({})

  const loadWeek = useCallback(async (start) => {
    setLoading(true)
    setError('')
    try {
      const url = '/api/meal-plans/week' + (start ? '?start=' + encodeURIComponent(start) : '')
      const res = await api(url)
      setData(res)
      setWeekStart(res.start)

      api('/api/nutrition/week?start=' + res.start)
        .then((n) => {
          const map = {}
          n.days.forEach((d) => { map[d.date] = d.calories })
          setNutrition(map)
        })
        .catch(() => setNutrition({}))
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadWeek(null)
  }, [loadWeek])

  const shiftWeek = (days) => {
    if (!weekStart) return
    loadWeek(toISO(addDays(parseISO(weekStart), days)))
  }

  const runAutoPlan = async () => {
    setAutoBusy(true)
    try {
      const res = await api('/api/smart-plan', {
        method: 'POST',
        body: {
          start_date: weekStart,
          diet: autoDiet || null,
          max_time: autoMaxTime || null,
          replace: autoReplace,
        },
      })
      toast(res.message)
      setAutoOpen(false)
      loadWeek(weekStart)
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setAutoBusy(false)
    }
  }

  /* ---------- picker ---------- */
  const openPicker = (nextSlot) => {
    setSlot(nextSlot)
    setSearch('')
    loadPicker('')
  }

  const loadPicker = async (query) => {
    setPickerLoading(true)
    try {
      const url = '/api/recipes?per_page=30' + (query ? '&q=' + encodeURIComponent(query) : '')
      const res = await api(url)
      setResults(res.recipes)
    } catch (err) {
      toast(err.message, 'error')
      setResults([])
    } finally {
      setPickerLoading(false)
    }
  }

  useEffect(() => {
    if (!slot) return
    const timer = setTimeout(() => loadPicker(search.trim()), 300)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search])

  const pickRecipe = async (recipeId) => {
    if (!slot) return
    try {
      if (slot.planId) {
        await api('/api/meal-plans/' + slot.planId, { method: 'PUT', body: { recipe_id: recipeId } })
        toast('Meal updated.')
      } else {
        await api('/api/meal-plans', {
          method: 'POST',
          body: { recipe_id: recipeId, meal_date: slot.date, meal_type: slot.mealType },
        })
        toast('Meal added to your plan.')
      }
      setSlot(null)
      loadWeek(weekStart)
    } catch (err) {
      toast(err.message, 'error')
    }
  }

  const removeMeal = async (plan) => {
    if (!window.confirm('Remove "' + plan.recipe.title + '" from this meal?')) return
    try {
      await api('/api/meal-plans/' + plan.id, { method: 'DELETE' })
      toast('Meal removed.')
      loadWeek(weekStart)
    } catch (err) {
      toast(err.message, 'error')
    }
  }

  const renderSlot = (day, mealType) => {
    const plan = day.meals[mealType]

    if (plan && plan.recipe) {
      return (
        <div className="mm-slot mm-slot-filled" key={mealType}>
          <span className="mm-slot-label">{mealType}</span>
          <div className="mm-slot-body">
            <img
              src={plan.recipe.image_url || IMG_FALLBACK}
              alt={plan.recipe.title}
              onError={(e) => {
                e.currentTarget.onerror = null
                e.currentTarget.src = IMG_FALLBACK
              }}
            />
            <div className="mm-slot-text">
              <Link className="mm-slot-title" to={'/recipes/' + plan.recipe.id}>{plan.recipe.title}</Link>
              <span className="mm-slot-meta">
                {formatTime(plan.recipe.total_time)} · {plan.recipe.difficulty}
              </span>
            </div>
          </div>
          <div className="mm-slot-actions">
            <button
              className="mm-icon-btn"
              type="button"
              title="Change recipe"
              onClick={() => openPicker({ date: day.date, mealType, planId: plan.id })}
            >
              <i className="bi bi-pencil-square"></i>
            </button>
            <button
              className="mm-icon-btn mm-icon-danger"
              type="button"
              title="Remove meal"
              onClick={() => removeMeal(plan)}
            >
              <i className="bi bi-trash3"></i>
            </button>
          </div>
        </div>
      )
    }

    return (
      <div className="mm-slot mm-slot-empty" key={mealType}>
        <span className="mm-slot-label">{mealType}</span>
        <button
          className="mm-add-btn"
          type="button"
          onClick={() => openPicker({ date: day.date, mealType, planId: null })}
        >
          <i className="bi bi-plus-lg"></i> Add meal
        </button>
      </div>
    )
  }

  const startDate = data ? parseISO(data.start) : null
  const endDate = data ? parseISO(data.end) : null

  return (
    <>
      <section className="mm-page-head">
        <div className="container">
          <h1>Weekly meal planner</h1>
          <p>Plan breakfast, lunch, dinner and snacks for every day of the week.</p>
        </div>
      </section>

      <section className="container mm-section pt-4">
        <div className="mm-week-bar">
          <button className="btn mm-btn-outline" type="button" onClick={() => shiftWeek(-7)}>
            <i className="bi bi-chevron-left"></i> Previous
          </button>
          <div className="text-center">
            <h5 className="mb-0">{startDate ? 'Week of ' + prettyDate(startDate) : 'Loading week...'}</h5>
            <small className="mm-muted">
              {startDate && endDate
                ? prettyDate(startDate) + ' – ' + prettyDate(endDate) + ' ' + endDate.getFullYear()
                : ''}
            </small>
          </div>
          <div className="d-flex gap-2 flex-wrap">
            <button className="btn mm-btn-primary" type="button" onClick={() => setAutoOpen(true)}>
              <i className="bi bi-stars"></i> Auto-plan week
            </button>
            <button className="btn mm-btn-outline" type="button" onClick={() => loadWeek(null)}>This week</button>
            <button className="btn mm-btn-outline" type="button" onClick={() => shiftWeek(7)}>
              Next <i className="bi bi-chevron-right"></i>
            </button>
          </div>
        </div>

        {error && <div className="alert alert-danger">{error}</div>}

        {loading ? (
          <Spinner text="Loading your plan..." />
        ) : (
          data && (
            <div className="mm-planner-grid">
              {data.days.map((day) => (
                <div className={'mm-day' + (day.is_today ? ' is-today' : '')} key={day.date}>
                  <div className="mm-day-head">
                    <h5>{day.day_name}</h5>
                    <span>
                      {day.short_date}{day.is_today ? ' · Today' : ''}
                      {nutrition[day.date] ? ' · ' : ''}
                      {nutrition[day.date] ? <span className="mm-day-kcal">{nutrition[day.date]} kcal</span> : null}
                    </span>
                  </div>
                  <div className="mm-day-meals">
                    {data.meal_types.map((type) => renderSlot(day, type))}
                  </div>
                </div>
              ))}
            </div>
          )
        )}

        <div className="mm-planner-foot">
          <Link to="/shopping-list" className="btn mm-btn-primary">
            <i className="bi bi-basket"></i> Go to shopping list
          </Link>
          <Link to="/recipes" className="btn mm-btn-outline">
            <i className="bi bi-search"></i> Find recipes to add
          </Link>
        </div>
      </section>

      <Modal
        open={Boolean(slot)}
        title={slot ? (slot.planId ? 'Change ' : 'Add ') + slot.mealType + ' · ' + slot.date : ''}
        onClose={() => setSlot(null)}
      >
        <div className="mm-search-wrap mb-3">
          <i className="bi bi-search"></i>
          <input
            type="search"
            className="form-control mm-input"
            placeholder="Search recipes by name or ingredient"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {pickerLoading ? (
          <Spinner text="Searching recipes..." />
        ) : results.length === 0 ? (
          <p className="text-center mm-muted py-4 mb-0">No recipes found.</p>
        ) : (
          <div className="mm-picker-list">
            {results.map((r) => (
              <button
                type="button"
                className="mm-picker-item"
                key={r.id}
                onClick={() => pickRecipe(r.id)}
              >
                <img
                  src={r.image_url || IMG_FALLBACK}
                  alt={r.title}
                  onError={(e) => {
                    e.currentTarget.onerror = null
                    e.currentTarget.src = IMG_FALLBACK
                  }}
                />
                <span className="mm-picker-text">
                  <strong>{r.title}</strong>
                  <small>{r.cuisine} · {r.category} · {formatTime(r.total_time)}</small>
                </span>
                <i className="bi bi-plus-circle"></i>
              </button>
            ))}
          </div>
        )}
      </Modal>

      <Modal
        open={autoOpen}
        title="Auto-plan my week"
        onClose={() => setAutoOpen(false)}
        footer={
          <>
            <button className="btn mm-btn-outline" type="button" onClick={() => setAutoOpen(false)}>Cancel</button>
            <button className="btn mm-btn-primary" type="button" onClick={runAutoPlan} disabled={autoBusy}>
              {autoBusy ? 'Planning...' : 'Fill my week'}
            </button>
          </>
        }
      >
        <p className="mm-muted small">
          MealMate fills every empty slot: a breakfast recipe for breakfast, lunch / dinner recipes
          for lunch and dinner, and it avoids repeating a dish across the week.
        </p>
        <div className="mb-3">
          <label className="form-label" htmlFor="autoDiet">Diet</label>
          <select id="autoDiet" className="form-select mm-input" value={autoDiet} onChange={(e) => setAutoDiet(e.target.value)}>
            <option value="">Any</option>
            <option value="Vegetarian">Vegetarian only</option>
            <option value="Non-Vegetarian">Non-Vegetarian only</option>
          </select>
        </div>
        <div className="mb-3">
          <label className="form-label" htmlFor="autoTime">Maximum total time</label>
          <select id="autoTime" className="form-select mm-input" value={autoMaxTime} onChange={(e) => setAutoMaxTime(e.target.value)}>
            <option value="">No limit</option>
            <option value="30">Under 30 min</option>
            <option value="45">Under 45 min</option>
            <option value="60">Under 60 min</option>
          </select>
        </div>
        <div className="form-check">
          <input
            className="form-check-input"
            type="checkbox"
            id="autoReplace"
            checked={autoReplace}
            onChange={(e) => setAutoReplace(e.target.checked)}
          />
          <label className="form-check-label" htmlFor="autoReplace">
            Replace meals that are already planned
          </label>
        </div>
      </Modal>
    </>
  )
}
