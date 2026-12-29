import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api, formatTime, IMG_FALLBACK } from '../api.js'
import { useToast } from '../toast.jsx'

/* One recipe card - used on the home page, discovery, favorites and dashboard. */
export default function RecipeCard({ recipe, onChange }) {
  const toast = useToast()
  const [isFavorite, setIsFavorite] = useState(Boolean(recipe.is_favorite))
  const [busy, setBusy] = useState(false)

  const toggleFavorite = async () => {
    setBusy(true)
    try {
      if (isFavorite) {
        await api('/api/favorites/' + recipe.id, { method: 'DELETE' })
        toast('Removed from favorites.')
      } else {
        await api('/api/favorites/' + recipe.id, { method: 'POST' })
        toast('Added to favorites.')
      }
      const next = !isFavorite
      setIsFavorite(next)
      if (onChange) onChange(recipe.id, next)
    } catch (err) {
      if (err.status === 401) {
        toast('Please log in to save favorites.', 'warning')
      } else {
        toast(err.message, 'error')
      }
    } finally {
      setBusy(false)
    }
  }

  const dietClass = recipe.diet === 'Vegetarian' ? 'mm-tag-veg' : 'mm-tag-nonveg'
  const dietShort = recipe.diet === 'Vegetarian' ? 'Veg' : 'Non-veg'

  return (
    <div className="col">
      <article className="mm-recipe-card">
        <Link className="mm-card-img" to={'/recipes/' + recipe.id}>
          <img
            src={recipe.image_url || IMG_FALLBACK}
            alt={recipe.title}
            loading="lazy"
            onError={(e) => {
              e.currentTarget.onerror = null
              e.currentTarget.src = IMG_FALLBACK
            }}
          />
          <span className={'mm-tag ' + dietClass}>{dietShort}</span>
          <span className="mm-tag mm-tag-time">
            <i className="bi bi-clock"></i> {formatTime(recipe.total_time)}
          </span>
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

          <p className="mm-recipe-desc">{recipe.description}</p>

          <div className="mm-recipe-meta">
            <span><i className="bi bi-globe-asia-australia"></i> {recipe.cuisine}</span>
            <span><i className="bi bi-egg-fried"></i> {recipe.category}</span>
            <span><i className="bi bi-speedometer2"></i> {recipe.difficulty}</span>
          </div>

          <div className="mm-recipe-times">
            <span><i className="bi bi-hourglass-split"></i> Prep {formatTime(recipe.preparation_time)}</span>
            <span><i className="bi bi-fire"></i> Cook {formatTime(recipe.cooking_time)}</span>
          </div>

          <div className="mm-card-actions">
            <Link className="btn btn-sm mm-btn-primary flex-grow-1" to={'/recipes/' + recipe.id}>
              View recipe
            </Link>
            <button
              className="btn btn-sm mm-btn-heart"
              type="button"
              onClick={toggleFavorite}
              disabled={busy}
              aria-label="Toggle favorite"
            >
              <i className={'bi ' + (isFavorite ? 'bi-heart-fill' : 'bi-heart')}></i>
            </button>
          </div>
        </div>
      </article>
    </div>
  )
}
