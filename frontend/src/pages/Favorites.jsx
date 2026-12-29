import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api.js'
import RecipeCard from '../components/RecipeCard.jsx'
import Spinner from '../components/Spinner.jsx'

export default function Favorites() {
  const [favorites, setFavorites] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let alive = true
    api('/api/favorites')
      .then((data) => alive && setFavorites(data.favorites))
      .catch((err) => alive && setError(err.message))
      .finally(() => alive && setLoading(false))
    return () => {
      alive = false
    }
  }, [])

  const handleChange = (recipeId, isFavorite) => {
    if (!isFavorite) setFavorites((list) => list.filter((r) => r.id !== recipeId))
  }

  return (
    <>
      <section className="mm-page-head">
        <div className="container">
          <h1>My favorites</h1>
          <p>Every recipe you saved, ready when you need it.</p>
        </div>
      </section>

      <section className="container mm-section pt-4">
        <div className="d-flex justify-content-between align-items-center mb-3">
          <p className="mm-muted mb-0">
            {loading ? 'Loading...' : favorites.length + ' saved recipe' + (favorites.length === 1 ? '' : 's')}
          </p>
          <Link to="/recipes" className="btn btn-sm mm-btn-outline">
            <i className="bi bi-plus-lg"></i> Find more recipes
          </Link>
        </div>

        {error && <div className="alert alert-danger">{error}</div>}

        {loading ? (
          <Spinner text="Loading your favorites..." />
        ) : favorites.length === 0 ? (
          <div className="mm-empty">
            <i className="bi bi-heart"></i>
            <h4>No favorites yet</h4>
            <p className="mm-muted">Tap the heart icon on any recipe card to save it here.</p>
            <Link to="/recipes" className="btn mm-btn-primary">Browse recipes</Link>
          </div>
        ) : (
          <div className="row row-cols-1 row-cols-sm-2 row-cols-lg-3 row-cols-xl-4 g-4">
            {favorites.map((recipe) => (
              <RecipeCard key={recipe.id} recipe={recipe} onChange={handleChange} />
            ))}
          </div>
        )}
      </section>
    </>
  )
}
