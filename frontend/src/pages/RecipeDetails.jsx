import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api, formatTime, IMG_FALLBACK, toISO } from '../api.js'
import { useAuth } from '../auth.jsx'
import { useToast } from '../toast.jsx'
import Modal from '../components/Modal.jsx'
import RecipeCard from '../components/RecipeCard.jsx'
import Spinner from '../components/Spinner.jsx'

export default function RecipeDetails() {
  const { id } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  const { user } = useAuth()

  const [recipe, setRecipe] = useState(null)
  const [similar, setSimilar] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [isFavorite, setIsFavorite] = useState(false)
  const [favBusy, setFavBusy] = useState(false)

  const [planOpen, setPlanOpen] = useState(false)
  const [mealDate, setMealDate] = useState(toISO(new Date()))
  const [mealType, setMealType] = useState('Dinner')
  const [planError, setPlanError] = useState('')
  const [planBusy, setPlanBusy] = useState(false)

  useEffect(() => {
    let alive = true
    setLoading(true)
    setError('')
    api('/api/recipes/' + id)
      .then((data) => {
        if (!alive) return
        setRecipe(data.recipe)
        setIsFavorite(Boolean(data.recipe.is_favorite))
      })
      .catch((err) => alive && setError(err.message))
      .finally(() => alive && setLoading(false))
    return () => {
      alive = false
    }
  }, [id])

  /* "You may also like" - recipes sharing ingredients with this one */
  useEffect(() => {
    if (!recipe) return
    let alive = true
    api('/api/recipes/' + recipe.id + '/similar')
      .then((data) => alive && setSimilar(data.recipes))
      .catch(() => alive && setSimilar([]))
    return () => {
      alive = false
    }
  }, [recipe])

  const toggleFavorite = async () => {
    if (!user) {
      toast('Please log in to save favorites.', 'warning')
      navigate('/login')
      return
    }
    setFavBusy(true)
    try {
      if (isFavorite) {
        await api('/api/favorites/' + recipe.id, { method: 'DELETE' })
        toast('Removed from favorites.')
      } else {
        await api('/api/favorites/' + recipe.id, { method: 'POST' })
        toast('Added to favorites.')
      }
      setIsFavorite(!isFavorite)
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setFavBusy(false)
    }
  }

  const openPlan = () => {
    if (!user) {
      toast('Please log in to build a meal plan.', 'warning')
      navigate('/login')
      return
    }
    setPlanError('')
    setPlanOpen(true)
  }

  const confirmPlan = async () => {
    setPlanError('')
    if (!mealDate) {
      setPlanError('Please choose a day.')
      return
    }
    setPlanBusy(true)
    try {
      await api('/api/meal-plans', {
        method: 'POST',
        body: { recipe_id: recipe.id, meal_date: mealDate, meal_type: mealType },
      })
      setPlanOpen(false)
      toast(recipe.title + ' added to ' + mealType + '.')
    } catch (err) {
      if (err.status === 401) {
        setPlanOpen(false)
        navigate('/login')
        return
      }
      setPlanError(err.message)
    } finally {
      setPlanBusy(false)
    }
  }

  if (loading) return <section className="container mm-section pt-4"><Spinner text="Loading recipe..." /></section>

  if (error || !recipe) {
    return (
      <section className="container mm-section pt-4">
        <div className="mm-empty">
          <i className="bi bi-exclamation-circle"></i>
          <h4>Recipe not found</h4>
          <p className="mm-muted">{error || 'This recipe does not exist.'}</p>
          <Link to="/recipes" className="btn mm-btn-primary">Back to recipes</Link>
        </div>
      </section>
    )
  }

  const nutrition = recipe.nutritional_information || {}
  const nutritionKeys = Object.keys(nutrition)
  const dietClass = recipe.diet === 'Vegetarian' ? 'mm-tag-veg' : 'mm-tag-nonveg'

  return (
    <section className="container mm-section pt-4">
      <nav aria-label="breadcrumb">
        <ol className="breadcrumb mm-breadcrumb">
          <li className="breadcrumb-item"><Link to="/">Home</Link></li>
          <li className="breadcrumb-item"><Link to="/recipes">Recipes</Link></li>
          <li className="breadcrumb-item active" aria-current="page">Recipe details</li>
        </ol>
      </nav>

      <div className="row g-4">
        <div className="col-lg-5">
          <div className="mm-detail-img">
            <img
              src={recipe.image_url || IMG_FALLBACK}
              alt={recipe.title}
              onError={(e) => {
                e.currentTarget.onerror = null
                e.currentTarget.src = IMG_FALLBACK
              }}
            />
            <span className={'mm-tag ' + dietClass}>{recipe.diet}</span>
          </div>

          {nutritionKeys.length > 0 && (
            <div className="mm-card mm-nutrition mt-4">
              <h5><i className="bi bi-clipboard2-pulse"></i> Nutrition per serving</h5>
              {nutritionKeys.map((key) => (
                <div className="mm-nutrition-row" key={key}>
                  <span>{key.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}</span>
                  <strong>{nutrition[key]}</strong>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="col-lg-7">
          <div className="mm-detail-top">
            <span className="mm-eyebrow">{recipe.cuisine} · {recipe.category}</span>
            <h1 className="mm-detail-title">{recipe.title}</h1>
            <div className="mm-detail-rating">
              <i className="bi bi-star-fill"></i> {Number(recipe.rating).toFixed(1)}{' '}
              <span className="mm-muted">· {recipe.difficulty}</span>
            </div>
            <p className="mm-detail-desc">{recipe.description}</p>
          </div>

          <div className="mm-detail-facts">
            <div className="mm-fact">
              <i className="bi bi-clock-history"></i><span>Prep time</span><strong>{recipe.preparation_time} min</strong>
            </div>
            <div className="mm-fact">
              <i className="bi bi-fire"></i><span>Cook time</span><strong>{recipe.cooking_time} min</strong>
            </div>
            <div className="mm-fact">
              <i className="bi bi-people"></i><span>Serves</span><strong>{recipe.servings}</strong>
            </div>
            <div className="mm-fact">
              <i className="bi bi-speedometer2"></i><span>Difficulty</span><strong>{recipe.difficulty}</strong>
            </div>
            <div className="mm-fact">
              <i className="bi bi-stopwatch"></i><span>Total time</span><strong>{formatTime(recipe.total_time)}</strong>
            </div>
          </div>

          <div className="mm-detail-actions">
            <button className="btn mm-btn-heart-lg" type="button" onClick={toggleFavorite} disabled={favBusy}>
              <i className={'bi ' + (isFavorite ? 'bi-heart-fill' : 'bi-heart')}></i>
              {isFavorite ? 'Remove from favorites' : 'Add to favorites'}
            </button>
            <button className="btn mm-btn-primary" type="button" onClick={openPlan}>
              <i className="bi bi-calendar-plus"></i> Add to meal plan
            </button>
          </div>

          <div className="mm-card mt-4">
            <h5><i className="bi bi-list-check"></i> Ingredients</h5>
            <ul className="mm-ingredient-list">
              {(recipe.ingredients || []).map((ing, i) => (
                <li key={i}>
                  <span className="mm-ing-name">{ing.name}</span>
                  <span className="mm-ing-qty">{[ing.amount, ing.unit].filter(Boolean).join(' ')}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mm-card mt-4">
            <h5><i className="bi bi-123"></i> Step by step instructions</h5>
            <ol className="mm-instruction-list">
              {(recipe.instructions || []).map((step, i) => (
                <li key={i}>
                  <span className="mm-step-index">{i + 1}</span>
                  <p>{step}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>

      {similar.length > 0 && (
        <div className="mt-5">
          <div className="mm-section-head mm-section-head-row">
            <div>
              <h3 className="mb-1">You may also like</h3>
              <p className="mb-0">Recipes that share ingredients or cuisine with {recipe.title}.</p>
            </div>
          </div>
          <div className="row row-cols-1 row-cols-sm-2 row-cols-lg-4 g-4">
            {similar.map((item) => (
              <RecipeCard key={item.id} recipe={item} />
            ))}
          </div>
        </div>
      )}

      <Modal
        open={planOpen}
        title="Add to meal plan"
        onClose={() => setPlanOpen(false)}
        footer={
          <>
            <button className="btn mm-btn-outline" type="button" onClick={() => setPlanOpen(false)}>Cancel</button>
            <button className="btn mm-btn-primary" type="button" onClick={confirmPlan} disabled={planBusy}>
              {planBusy ? 'Adding...' : 'Add to plan'}
            </button>
          </>
        }
      >
        <p className="mm-muted">Adding: {recipe.title}</p>
        <div className="mb-3">
          <label className="form-label" htmlFor="planDate">Day</label>
          <input
            type="date"
            id="planDate"
            className="form-control mm-input"
            value={mealDate}
            onChange={(e) => setMealDate(e.target.value)}
          />
        </div>
        <div className="mb-2">
          <label className="form-label" htmlFor="planMealType">Meal</label>
          <select
            id="planMealType"
            className="form-select mm-input"
            value={mealType}
            onChange={(e) => setMealType(e.target.value)}
          >
            <option value="Breakfast">Breakfast</option>
            <option value="Lunch">Lunch</option>
            <option value="Dinner">Dinner</option>
            <option value="Snacks">Snacks</option>
          </select>
        </div>
        {planError && <div className="alert alert-danger mt-3 mb-0">{planError}</div>}
      </Modal>
    </section>
  )
}
