import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../api.js'
import RecipeCard from '../components/RecipeCard.jsx'
import Spinner from '../components/Spinner.jsx'

const TILES = [
  { icon: 'bi-sunrise', title: 'Breakfast', text: 'Start the day right', to: '/recipes?category=Breakfast' },
  { icon: 'bi-sun', title: 'Lunch', text: 'Hearty midday meals', to: '/recipes?category=Lunch' },
  { icon: 'bi-moon-stars', title: 'Dinner', text: 'Evening favourites', to: '/recipes?category=Dinner' },
  { icon: 'bi-cup-hot', title: 'Snacks', text: 'Quick bites & chai time', to: '/recipes?category=Snacks' },
  { icon: 'bi-heart-pulse', title: 'Healthy Food', text: 'Light meals under 20 min', to: '/recipes?max_time=20&sort=rating' },
  { icon: 'bi-leaf', title: 'Vegetarian', text: 'Meat-free recipes', to: '/recipes?diet=Vegetarian' },
]

export default function Home() {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [featured, setFeatured] = useState([])
  const [total, setTotal] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let alive = true
    api('/api/recipes?sort=rating&per_page=6')
      .then((data) => alive && setFeatured(data.recipes))
      .catch(() => alive && setFeatured([]))
      .finally(() => alive && setLoading(false))

    api('/api/recipes/meta')
      .then((meta) => alive && setTotal(meta.total))
      .catch(() => {})

    return () => {
      alive = false
    }
  }, [])

  const submit = (e) => {
    e.preventDefault()
    const q = query.trim()
    navigate('/recipes' + (q ? '?q=' + encodeURIComponent(q) : ''))
  }

  return (
    <>
      {/* HERO */}
      <section className="mm-hero">
        <div className="container">
          <div className="row align-items-center g-5">
            <div className="col-lg-6">
              <span className="mm-eyebrow">
                <i className="bi bi-stars"></i> Recipe discovery made simple
              </span>
              <h1 className="mm-hero-title">
                Cook something
                <br />
                great <span>every day.</span>
              </h1>
              <p className="mm-hero-text">
                Search {total ? total : '28'}+ hand picked recipes, save your favourites, build a weekly
                meal plan and get an automatic grocery shopping list.
              </p>

              <form className="mm-hero-search" onSubmit={submit} role="search">
                <i className="bi bi-search"></i>
                <input
                  type="search"
                  className="form-control"
                  placeholder="Search by dish, ingredient or cuisine..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
                <button className="btn mm-btn-primary" type="submit">Search</button>
              </form>

              <div className="mm-hero-actions">
                <Link to="/recipes" className="btn mm-btn-primary">
                  <i className="bi bi-search"></i> Explore Recipes
                </Link>
                <Link to="/meal-planner" className="btn mm-btn-outline">
                  <i className="bi bi-calendar2-week"></i> Plan Your Meals
                </Link>
              </div>

              <div className="mm-hero-tags">
                <span>Popular:</span>
                <Link to="/recipes?q=dosa">Dosa</Link>
                <Link to="/recipes?q=paneer">Paneer</Link>
                <Link to="/recipes?q=biryani">Biryani</Link>
                <Link to="/recipes?category=Breakfast">Breakfast</Link>
                <Link to="/recipes?category=Snacks">Snacks</Link>
              </div>
            </div>

            <div className="col-lg-6">
              <div className="mm-hero-art">
                <img src="/static/images/masala-dosa.svg" alt="Masala Dosa illustration" />
                <div className="mm-hero-float mm-float-1">
                  <i className="bi bi-clock-history"></i> 40 min meals
                </div>
                <div className="mm-hero-float mm-float-2">
                  <i className="bi bi-star-fill"></i> 4.8 top rated
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* STATS */}
      <section className="mm-stats-strip">
        <div className="container">
          <div className="row text-center g-3">
            <div className="col-6 col-lg-3">
              <div className="mm-stat"><span className="mm-stat-num">{total ?? '…'}</span><span>Recipes</span></div>
            </div>
            <div className="col-6 col-lg-3">
              <div className="mm-stat"><span className="mm-stat-num">4</span><span>Meal categories</span></div>
            </div>
            <div className="col-6 col-lg-3">
              <div className="mm-stat"><span className="mm-stat-num">7</span><span>Day weekly planner</span></div>
            </div>
            <div className="col-6 col-lg-3">
              <div className="mm-stat"><span className="mm-stat-num">1</span><span>Click grocery list</span></div>
            </div>
          </div>
        </div>
      </section>

      {/* CATEGORY TILES */}
      <section className="mm-section">
        <div className="container">
          <div className="mm-section-head">
            <h2>Browse by meal</h2>
            <p>Pick a category and find your next dish.</p>
          </div>
          <div className="row g-3">
            {TILES.map((tile) => (
              <div className="col-6 col-md-4 col-lg-2" key={tile.title}>
                <Link className="mm-tile" to={tile.to}>
                  <i className={'bi ' + tile.icon}></i>
                  <h5>{tile.title}</h5>
                  <span>{tile.text}</span>
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FEATURED */}
      <section className="mm-section mm-section-alt">
        <div className="container">
          <div className="mm-section-head mm-section-head-row">
            <div>
              <h2>Top rated recipes</h2>
              <p>Loved by everyone — these are the highest rated dishes on MealMate.</p>
            </div>
            <Link to="/recipes" className="btn mm-btn-outline">
              View all recipes <i className="bi bi-arrow-right"></i>
            </Link>
          </div>

          {loading ? (
            <Spinner text="Loading recipes..." />
          ) : (
            <div className="row row-cols-1 row-cols-sm-2 row-cols-lg-3 g-4">
              {featured.map((recipe) => (
                <RecipeCard key={recipe.id} recipe={recipe} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="mm-section">
        <div className="container">
          <div className="mm-section-head">
            <h2>How MealMate works</h2>
            <p>Three simple steps from "what should I cook?" to dinner on the table.</p>
          </div>
          <div className="row g-4">
            <div className="col-md-4">
              <div className="mm-step-card">
                <span className="mm-step-num">1</span>
                <i className="bi bi-search-heart"></i>
                <h5>Discover recipes</h5>
                <p>Search by name, ingredient or cuisine and filter by meal type, diet or cooking time.</p>
              </div>
            </div>
            <div className="col-md-4">
              <div className="mm-step-card">
                <span className="mm-step-num">2</span>
                <i className="bi bi-calendar2-week"></i>
                <h5>Plan your week</h5>
                <p>Add recipes to breakfast, lunch, dinner and snacks for each day of the week.</p>
              </div>
            </div>
            <div className="col-md-4">
              <div className="mm-step-card">
                <span className="mm-step-num">3</span>
                <i className="bi bi-basket"></i>
                <h5>Get your grocery list</h5>
                <p>MealMate combines all the ingredients you need into one ready shopping list.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="mm-cta">
        <div className="container">
          <div className="mm-cta-box">
            <div>
              <h2>Ready to plan this week's meals?</h2>
              <p>Create a free account and start saving recipes and building your weekly plan.</p>
            </div>
            <div className="d-flex gap-2 flex-wrap">
              <Link to="/register" className="btn mm-btn-light">Get started free</Link>
              <Link to="/recipes" className="btn mm-btn-ghost">Browse recipes</Link>
            </div>
          </div>
        </div>
      </section>
    </>
  )
}
