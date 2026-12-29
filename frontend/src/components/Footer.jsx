import { Link } from 'react-router-dom'
import { useAuth } from '../auth.jsx'

export default function Footer() {
  const { user } = useAuth()

  return (
    <footer className="mm-footer">
      <div className="container">
        <div className="row gy-4">
          <div className="col-lg-5">
            <Link className="navbar-brand mm-brand mb-2" to="/">
              <span className="mm-brand-mark">
                <i className="bi bi-egg-fried"></i>
              </span>
              <span>
                Meal<span className="mm-brand-accent">Mate</span>
              </span>
            </Link>
            <p className="mm-footer-text">
              Discover recipes, plan your week and turn it into a ready grocery list — all in one place.
            </p>
            <p className="mm-footer-text mb-0">
              <i className="bi bi-envelope"></i> hello@mealmate.example
              <br />
              <i className="bi bi-telephone"></i> +91 00000 00000{' '}
              <span className="mm-footer-note">(placeholder)</span>
            </p>
          </div>

          <div className="col-6 col-lg-3">
            <h6 className="mm-footer-title">Explore</h6>
            <ul className="mm-footer-links">
              <li><Link to="/recipes">All Recipes</Link></li>
              <li><Link to="/meal-planner">Weekly Planner</Link></li>
              <li><Link to="/favorites">Favorites</Link></li>
              <li><Link to="/shopping-list">Shopping List</Link></li>
            </ul>
          </div>

          <div className="col-6 col-lg-4">
            <h6 className="mm-footer-title">Account</h6>
            <ul className="mm-footer-links">
              {user ? (
                <>
                  <li><Link to="/dashboard">Dashboard</Link></li>
                  <li><Link to="/favorites">My Favorites</Link></li>
                </>
              ) : (
                <>
                  <li><Link to="/login">Login</Link></li>
                  <li><Link to="/register">Create an account</Link></li>
                </>
              )}
            </ul>
          </div>
        </div>
        <hr className="mm-footer-line" />
        <p className="mm-footer-copy mb-0">
          © 2026 MealMate · Spring Boot REST API + React (Vite) + MySQL
        </p>
      </div>
    </footer>
  )
}
