import { useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth.jsx'
import { useToast } from '../toast.jsx'

export default function Navbar() {
  const { user, logout } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)

  const close = () => setOpen(false)

  const handleLogout = async () => {
    close()
    await logout()
    toast('Logged out successfully.')
    navigate('/')
  }

  const linkClass = ({ isActive }) => 'nav-link' + (isActive ? ' active' : '')

  return (
    <nav className="navbar navbar-expand-lg mm-nav sticky-top">
      <div className="container">
        <Link className="navbar-brand mm-brand" to="/" onClick={close}>
          <span className="mm-brand-mark">
            <i className="bi bi-egg-fried"></i>
          </span>
          <span>
            Meal<span className="mm-brand-accent">Mate</span>
          </span>
        </Link>

        <button
          className="navbar-toggler"
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-label="Toggle navigation"
          aria-expanded={open}
        >
          <span className="navbar-toggler-icon"></span>
        </button>

        <div className={'collapse navbar-collapse' + (open ? ' show' : '')}>
          <ul className="navbar-nav mx-auto mb-2 mb-lg-0">
            <li className="nav-item">
              <NavLink to="/" end className={linkClass} onClick={close}>Home</NavLink>
            </li>
            <li className="nav-item">
              <NavLink to="/recipes" className={linkClass} onClick={close}>Recipes</NavLink>
            </li>
            <li className="nav-item">
              <NavLink to="/favorites" className={linkClass} onClick={close}>Favorites</NavLink>
            </li>
            <li className="nav-item">
              <NavLink to="/meal-planner" className={linkClass} onClick={close}>Meal Planner</NavLink>
            </li>
            <li className="nav-item">
              <NavLink to="/shopping-list" className={linkClass} onClick={close}>Shopping List</NavLink>
            </li>
            <li className="nav-item">
              <NavLink to="/smart" className={linkClass} onClick={close}>
                <i className="bi bi-stars"></i> Smart
              </NavLink>
            </li>
            {user && (
              <li className="nav-item">
                <NavLink to="/dashboard" className={linkClass} onClick={close}>Dashboard</NavLink>
              </li>
            )}
          </ul>

          <div className="d-flex align-items-center gap-2 mm-nav-actions">
            {user ? (
              <>
                <span className="mm-user-chip">
                  <i className="bi bi-person-circle"></i> {user.username}
                </span>
                <button className="btn btn-sm mm-btn-outline" type="button" onClick={handleLogout}>
                  <i className="bi bi-box-arrow-right"></i> Logout
                </button>
              </>
            ) : (
              <>
                <Link className="btn btn-sm mm-btn-outline" to="/login" onClick={close}>Login</Link>
                <Link className="btn btn-sm mm-btn-primary" to="/register" onClick={close}>Sign up free</Link>
              </>
            )}
          </div>
        </div>
      </div>
    </nav>
  )
}
