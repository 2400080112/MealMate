import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { api } from '../api.js'
import RecipeCard from '../components/RecipeCard.jsx'
import Spinner from '../components/Spinner.jsx'

const EMPTY_META = { cuisines: [], cuisine_groups: { Indian: [], International: [] } }

export default function Recipes() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [meta, setMeta] = useState(EMPTY_META)
  const [data, setData] = useState({ recipes: [], total: 0, page: 1, pages: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [searchText, setSearchText] = useState(searchParams.get('q') || '')

  const params = useMemo(
    () => ({
      q: searchParams.get('q') || '',
      diet: searchParams.get('diet') || '',
      category: searchParams.get('category') || '',
      cuisine_group: searchParams.get('cuisine_group') || '',
      cuisine: searchParams.get('cuisine') || '',
      difficulty: searchParams.get('difficulty') || '',
      max_time: searchParams.get('max_time') || '',
      sort: searchParams.get('sort') || 'rating',
      page: Number(searchParams.get('page') || 1),
    }),
    [searchParams],
  )

  /* update one filter in the URL (page goes back to 1) */
  const setParam = (key, value) => {
    const next = new URLSearchParams(searchParams)
    if (value) next.set(key, value)
    else next.delete(key)
    if (key !== 'page') next.delete('page')
    setSearchParams(next)
  }

  /* filter options */
  useEffect(() => {
    api('/api/recipes/meta').then(setMeta).catch(() => {})
  }, [])

  /* keep the search box in sync when the URL changes (back button, links) */
  useEffect(() => {
    setSearchText(params.q)
  }, [params.q])

  /* debounce typing -> ?q=... */
  useEffect(() => {
    if (searchText === params.q) return
    const timer = setTimeout(() => setParam('q', searchText.trim()), 350)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchText])

  /* load the recipes whenever a filter changes */
  useEffect(() => {
    let alive = true
    setLoading(true)
    setError('')

    const query = new URLSearchParams()
    if (params.q) query.set('q', params.q)
    if (params.diet) query.set('diet', params.diet)
    if (params.category) query.set('category', params.category)
    if (params.cuisine_group) query.set('cuisine_group', params.cuisine_group)
    if (params.cuisine) query.set('cuisine', params.cuisine)
    if (params.difficulty) query.set('difficulty', params.difficulty)
    if (params.max_time) query.set('max_time', params.max_time)
    query.set('sort', params.sort)
    query.set('page', params.page)
    query.set('per_page', 12)

    api('/api/recipes?' + query.toString())
      .then((res) => alive && setData(res))
      .catch((err) => alive && setError(err.message))
      .finally(() => alive && setLoading(false))

    return () => {
      alive = false
    }
  }, [params])

  const cuisineOptions =
    params.cuisine_group === 'indian'
      ? meta.cuisine_groups.Indian
      : params.cuisine_group === 'international'
        ? meta.cuisine_groups.International
        : meta.cuisines

  const changeGroup = (value) => {
    const next = new URLSearchParams(searchParams)
    if (value) next.set('cuisine_group', value)
    else next.delete('cuisine_group')
    next.delete('cuisine')
    next.delete('page')
    setSearchParams(next)
  }

  const clearFilters = () => {
    setSearchText('')
    setSearchParams(new URLSearchParams())
  }

  const pages = []
  for (let p = 1; p <= data.pages; p++) pages.push(p)

  return (
    <>
      <section className="mm-page-head">
        <div className="container">
          <h1>Discover recipes</h1>
          <p>Search by dish name, ingredient or cuisine, then narrow it down with filters.</p>
        </div>
      </section>

      <section className="container mm-section pt-4">
        <div className="mm-filter-bar">
          <div className="row g-3 align-items-end">
            <div className="col-lg-4 col-md-6">
              <label className="form-label" htmlFor="searchInput">Search</label>
              <div className="mm-search-wrap">
                <i className="bi bi-search"></i>
                <input
                  type="search"
                  id="searchInput"
                  className="form-control mm-input"
                  placeholder="Recipe name, ingredient or cuisine"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                />
              </div>
            </div>

            <div className="col-lg-2 col-md-6">
              <label className="form-label" htmlFor="dietFilter">Diet</label>
              <select
                id="dietFilter"
                className="form-select mm-input"
                value={params.diet}
                onChange={(e) => setParam('diet', e.target.value)}
              >
                <option value="">All diets</option>
                <option value="Vegetarian">Vegetarian</option>
                <option value="Non-Vegetarian">Non-Vegetarian</option>
              </select>
            </div>

            <div className="col-lg-2 col-md-4">
              <label className="form-label" htmlFor="categoryFilter">Meal</label>
              <select
                id="categoryFilter"
                className="form-select mm-input"
                value={params.category}
                onChange={(e) => setParam('category', e.target.value)}
              >
                <option value="">All meals</option>
                <option value="Breakfast">Breakfast</option>
                <option value="Lunch">Lunch</option>
                <option value="Dinner">Dinner</option>
                <option value="Snacks">Snacks</option>
              </select>
            </div>

            <div className="col-lg-2 col-md-4">
              <label className="form-label" htmlFor="cuisineGroupFilter">Cuisine type</label>
              <select
                id="cuisineGroupFilter"
                className="form-select mm-input"
                value={params.cuisine_group}
                onChange={(e) => changeGroup(e.target.value)}
              >
                <option value="">All</option>
                <option value="indian">Indian cuisine</option>
                <option value="international">International cuisine</option>
              </select>
            </div>

            <div className="col-lg-2 col-md-4">
              <label className="form-label" htmlFor="cuisineFilter">Cuisine</label>
              <select
                id="cuisineFilter"
                className="form-select mm-input"
                value={params.cuisine}
                onChange={(e) => setParam('cuisine', e.target.value)}
              >
                <option value="">All cuisines</option>
                {cuisineOptions.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div className="col-lg-2 col-md-4">
              <label className="form-label" htmlFor="difficultyFilter">Difficulty</label>
              <select
                id="difficultyFilter"
                className="form-select mm-input"
                value={params.difficulty}
                onChange={(e) => setParam('difficulty', e.target.value)}
              >
                <option value="">Any level</option>
                <option value="Easy">Easy</option>
                <option value="Medium">Medium</option>
                <option value="Hard">Hard</option>
              </select>
            </div>

            <div className="col-lg-2 col-md-4">
              <label className="form-label" htmlFor="timeFilter">Time</label>
              <select
                id="timeFilter"
                className="form-select mm-input"
                value={params.max_time}
                onChange={(e) => setParam('max_time', e.target.value)}
              >
                <option value="">Any time</option>
                <option value="15">Under 15 min</option>
                <option value="30">Under 30 min</option>
                <option value="45">Under 45 min</option>
                <option value="60">Under 60 min</option>
              </select>
            </div>
          </div>

          <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mt-3 pt-3 mm-filter-foot">
            <p className="mb-0 mm-muted" id="resultCount">
              {loading
                ? 'Loading recipes...'
                : data.total === 0
                  ? 'No recipes found'
                  : 'Showing ' + data.recipes.length + ' of ' + data.total + ' recipe' + (data.total === 1 ? '' : 's')}
            </p>
            <div className="d-flex align-items-center gap-2">
              <label htmlFor="sortFilter" className="mm-muted mb-0 small">Sort by</label>
              <select
                id="sortFilter"
                className="form-select form-select-sm mm-input mm-sort"
                value={params.sort}
                onChange={(e) => setParam('sort', e.target.value)}
              >
                <option value="rating">Top rated</option>
                <option value="time">Quickest first</option>
                <option value="title">Name (A-Z)</option>
                <option value="newest">Newest</option>
              </select>
              <button id="clearFilters" className="btn btn-sm mm-btn-outline" type="button" onClick={clearFilters}>
                Clear filters
              </button>
            </div>
          </div>
        </div>

        {error && <div className="alert alert-danger mt-4">{error}</div>}

        {loading ? (
          <Spinner text="Loading recipes..." />
        ) : data.recipes.length === 0 ? (
          <div className="mm-empty mt-4">
            <i className="bi bi-emoji-frown"></i>
            <h5>No recipes match your filters</h5>
            <p className="mm-muted">Try a different keyword or clear the filters.</p>
          </div>
        ) : (
          <div className="row row-cols-1 row-cols-sm-2 row-cols-lg-3 row-cols-xl-4 g-4 mt-3">
            {data.recipes.map((recipe) => (
              <RecipeCard key={recipe.id} recipe={recipe} />
            ))}
          </div>
        )}

        {data.pages > 1 && (
          <nav aria-label="Recipe pages">
            <ul className="pagination justify-content-center mm-pagination mt-4">
              <li className={'page-item' + (data.page === 1 ? ' disabled' : '')}>
                <button className="page-link" onClick={() => setParam('page', String(data.page - 1))}>
                  &laquo;
                </button>
              </li>
              {pages.map((p) => (
                <li key={p} className={'page-item' + (p === data.page ? ' active' : '')}>
                  <button className="page-link" onClick={() => setParam('page', String(p))}>{p}</button>
                </li>
              ))}
              <li className={'page-item' + (data.page === data.pages ? ' disabled' : '')}>
                <button className="page-link" onClick={() => setParam('page', String(data.page + 1))}>
                  &raquo;
                </button>
              </li>
            </ul>
          </nav>
        )}
      </section>
    </>
  )
}
