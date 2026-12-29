import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, formatTime, IMG_FALLBACK } from '../api.js'
import RecipeCard from '../components/RecipeCard.jsx'
import Spinner from '../components/Spinner.jsx'

const MEAL_TYPES = ['Breakfast', 'Lunch', 'Dinner', 'Snacks']
const MEAL_ICONS = {
  Breakfast: 'bi-sunrise',
  Lunch: 'bi-sun',
  Dinner: 'bi-moon-stars',
  Snacks: 'bi-cup-hot',
}

export default function Dashboard() {
  const [data, setData] = useState(null)
  const [nutrition, setNutrition] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let alive = true
    api('/api/dashboard')
      .then((res) => alive && setData(res))
      .catch((err) => alive && setError(err.message))
      .finally(() => alive && setLoading(false))

    api('/api/nutrition/week')
      .then((res) => alive && setNutrition(res))
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [])

  if (loading) {
    return (
      <section className="container mm-section pt-4">
        <Spinner text="Loading your dashboard..." />
      </section>
    )
  }

  if (error || !data) {
    return (
      <section className="container mm-section pt-4">
        <div className="alert alert-danger">{error || 'Could not load the dashboard.'}</div>
      </section>
    )
  }

  const { user, stats, today_meals: todayMeals, week_overview: week, upcoming_meals: upcoming, shopping_summary: shopping, recent_favorites: recent } = data

  return (
    <>
      <section className="mm-page-head mm-dashboard-head">
        <div className="container">
          <h1>Welcome back, {user.username}</h1>
          <p>Today is {data.today_date} — here is your kitchen at a glance.</p>
        </div>
      </section>

      <section className="container mm-section pt-4">
        {/* STAT CARDS */}
        <div className="row g-4">
          <div className="col-6 col-lg-3">
            <div className="mm-stat-card">
              <div className="mm-stat-icon mm-stat-green"><i className="bi bi-journal-richtext"></i></div>
              <div>
                <div className="mm-stat-value">{stats.total_recipes}</div>
                <div className="mm-stat-label">Available recipes</div>
              </div>
            </div>
          </div>
          <div className="col-6 col-lg-3">
            <div className="mm-stat-card">
              <div className="mm-stat-icon mm-stat-orange"><i className="bi bi-heart-fill"></i></div>
              <div>
                <div className="mm-stat-value">{stats.favorite_count}</div>
                <div className="mm-stat-label">Favorite recipes</div>
              </div>
            </div>
          </div>
          <div className="col-6 col-lg-3">
            <div className="mm-stat-card">
              <div className="mm-stat-icon mm-stat-blue"><i className="bi bi-calendar2-check"></i></div>
              <div>
                <div className="mm-stat-value">{stats.planned_meals_count}</div>
                <div className="mm-stat-label">Planned meals</div>
              </div>
            </div>
          </div>
          <div className="col-6 col-lg-3">
            <div className="mm-stat-card">
              <div className="mm-stat-icon mm-stat-cream"><i className="bi bi-basket"></i></div>
              <div>
                <div className="mm-stat-value">{shopping.remaining}</div>
                <div className="mm-stat-label">Items to buy</div>
              </div>
            </div>
          </div>
        </div>

        {/* TODAY + THIS WEEK */}
        <div className="row g-4 mt-1">
          <div className="col-lg-4">
            <div className="mm-card h-100">
              <div className="mm-card-head">
                <h5 className="mb-0"><i className="bi bi-sun"></i> Today's meals</h5>
                <span className="mm-muted small">{data.today_date}</span>
              </div>
              <div className="mm-today-list">
                {MEAL_TYPES.map((type) => {
                  const plan = todayMeals ? todayMeals[type] : null
                  const icon = MEAL_ICONS[type]

                  if (plan && plan.recipe) {
                    return (
                      <div className="mm-today-row is-filled" key={type}>
                        <span className="mm-today-slot"><i className={'bi ' + icon}></i> {type}</span>
                        <Link className="mm-today-recipe" to={'/recipes/' + plan.recipe.id}>
                          {plan.recipe.title}
                        </Link>
                      </div>
                    )
                  }

                  return (
                    <div className="mm-today-row" key={type}>
                      <span className="mm-today-slot"><i className={'bi ' + icon}></i> {type}</span>
                      <span className="mm-today-empty">Nothing planned</span>
                      <Link className="mm-today-add" to="/meal-planner">Add</Link>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>

          <div className="col-lg-8">
            <div className="mm-card h-100">
              <div className="mm-card-head">
                <h5 className="mb-0"><i className="bi bi-calendar2-week"></i> This week at a glance</h5>
                <Link to="/meal-planner" className="btn btn-sm mm-btn-outline">Open planner</Link>
              </div>
              <div className="mm-week-strip">
                {week.map((day) => (
                  <div className={'mm-week-day' + (day.is_today ? ' is-today' : '')} key={day.date}>
                    <span className="mm-week-name">{day.day_name.slice(0, 3)}</span>
                    <span className="mm-week-date">{day.short_date}</span>
                    <span className="mm-week-dots">
                      {MEAL_TYPES.map((type) => (
                        <span
                          key={type}
                          className={'mm-week-dot' + (day.meals[type] ? ' is-on' : '')}
                          title={type + ': ' + (day.meals[type] || 'not planned')}
                        ></span>
                      ))}
                    </span>
                    <span className="mm-week-count">{day.meal_count}/4</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* WEEKLY NUTRITION */}
        {nutrition && (
          <div className="row g-4 mt-1">
            <div className="col-12">
              <div className="mm-card">
                <div className="mm-card-head">
                  <h5 className="mb-0"><i className="bi bi-activity"></i> This week's nutrition</h5>
                  <span className="mm-muted small">
                    about {Math.round(nutrition.average.calories)} kcal and {nutrition.average.protein} g protein per day
                  </span>
                </div>
                <div className="mm-nutrition-strip">
                  {nutrition.days.map((day) => {
                    const max = Math.max(...nutrition.days.map((d) => d.calories), 1)
                    return (
                      <div className={'mm-nutrition-day' + (day.is_today ? ' is-today' : '')} key={day.date}>
                        <div className="mm-nutrition-bar">
                          <div
                            className="mm-nutrition-fill"
                            style={{ height: Math.round((day.calories / max) * 100) + '%' }}
                          ></div>
                        </div>
                        <strong>{day.calories}</strong>
                        <span>{day.day_name.slice(0, 3)}</span>
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="row g-4 mt-1">
          {/* UPCOMING */}
          <div className="col-lg-7">
            <div className="mm-card">
              <div className="mm-card-head">
                <h5 className="mb-0"><i className="bi bi-calendar-event"></i> Upcoming meals</h5>
                <Link to="/meal-planner" className="btn btn-sm mm-btn-outline">Open planner</Link>
              </div>

              {upcoming.length === 0 ? (
                <div className="mm-empty mm-empty-sm">
                  <i className="bi bi-calendar-x"></i>
                  <h6>No upcoming meals</h6>
                  <p className="mm-muted">Open the meal planner to add something delicious.</p>
                  <Link to="/meal-planner" className="btn btn-sm mm-btn-primary">Plan my week</Link>
                </div>
              ) : (
                <ul className="mm-upcoming-list">
                  {upcoming.map((meal) => {
                    const r = meal.recipe || {}
                    return (
                      <li key={meal.id}>
                        <img
                          src={r.image_url || IMG_FALLBACK}
                          alt={r.title || ''}
                          onError={(e) => {
                            e.currentTarget.onerror = null
                            e.currentTarget.src = IMG_FALLBACK
                          }}
                        />
                        <div className="mm-upcoming-info">
                          <Link to={'/recipes/' + (r.id || '')}>{r.title || 'Recipe'}</Link>
                          <span>{meal.day_name} · {meal.meal_type}</span>
                        </div>
                        <span className="mm-upcoming-date">{meal.meal_date}</span>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
          </div>

          {/* SHOPPING + QUICK NAVIGATION */}
          <div className="col-lg-5">
            <div className="mm-card">
              <div className="mm-card-head">
                <h5 className="mb-0"><i className="bi bi-basket"></i> Shopping list</h5>
                <Link to="/shopping-list" className="btn btn-sm mm-btn-outline">Open list</Link>
              </div>

              {shopping.total === 0 ? (
                <p className="mm-muted small mb-0">
                  Your shopping list is empty. Generate it from your meal plan.
                </p>
              ) : (
                <>
                  <p className="mm-muted small mb-3">
                    {shopping.purchased} of {shopping.total} items already purchased · {shopping.remaining} left to buy.
                  </p>
                  <ul className="mm-mini-list">
                    {shopping.items.map((item) => (
                      <li key={item.id}>
                        <i className="bi bi-circle"></i> {item.ingredient_name}
                        {item.quantity ? <span className="mm-muted"> ({item.quantity})</span> : null}
                      </li>
                    ))}
                    {shopping.remaining > shopping.items.length && (
                      <li className="mm-muted">
                        +{shopping.remaining - shopping.items.length} more items…
                      </li>
                    )}
                  </ul>
                </>
              )}
            </div>

            <div className="mm-card mt-4">
              <h5><i className="bi bi-lightning-charge"></i> Quick navigation</h5>
              <div className="mm-quick-links">
                <Link to="/recipes" className="mm-quick-link"><i className="bi bi-search"></i> Discover recipes</Link>
                <Link to="/favorites" className="mm-quick-link"><i className="bi bi-heart"></i> My favorites</Link>
                <Link to="/meal-planner" className="mm-quick-link"><i className="bi bi-calendar2-week"></i> Weekly meal planner</Link>
                <Link to="/shopping-list" className="mm-quick-link"><i className="bi bi-basket"></i> Shopping list</Link>
              </div>
            </div>
          </div>
        </div>

        {/* RECENT FAVORITES */}
        <div className="mt-4">
          <div className="mm-section-head mm-section-head-row">
            <div>
              <h3 className="mb-1">Recently saved recipes</h3>
              <p className="mb-0">Your latest favorites.</p>
            </div>
            <Link to="/favorites" className="btn btn-sm mm-btn-outline">View all</Link>
          </div>

          {recent.length === 0 ? (
            <div className="mm-empty mm-empty-sm">
              <i className="bi bi-heart"></i>
              <h6>No favorites yet</h6>
              <p className="mm-muted">Tap the heart on any recipe to save it here.</p>
              <Link to="/recipes" className="btn btn-sm mm-btn-primary">Browse recipes</Link>
            </div>
          ) : (
            <div className="row row-cols-1 row-cols-sm-2 row-cols-lg-4 g-4">
              {recent.map((recipe) => (
                <RecipeCard key={recipe.id} recipe={recipe} />
              ))}
            </div>
          )}
        </div>
      </section>
    </>
  )
}
