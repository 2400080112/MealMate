import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth.jsx'
import { useToast } from '../toast.jsx'

export default function Login() {
  const { user, loading, login } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (!loading && user) return <Navigate to="/dashboard" replace />

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    if (!email.trim() || !password) {
      setError('Please enter your email and password.')
      return
    }
    setBusy(true)
    try {
      await login(email.trim(), password)
      toast('Login successful. Welcome back!')
      navigate('/dashboard')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="mm-auth-section">
      <div className="container">
        <div className="row justify-content-center">
          <div className="col-md-7 col-lg-5">
            <div className="mm-auth-card">
              <div className="mm-auth-icon"><i className="bi bi-box-arrow-in-right"></i></div>
              <h2 className="text-center">Welcome back</h2>
              <p className="text-center mm-muted mb-4">
                Log in to see your favorites, meal plan and shopping list.
              </p>

              {error && <div className="alert alert-danger" role="alert">{error}</div>}

              <form onSubmit={submit} noValidate>
                <div className="mb-3">
                  <label htmlFor="email" className="form-label">Email address</label>
                  <input
                    type="email"
                    id="email"
                    className="form-control mm-input"
                    placeholder="you@example.com"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
                <div className="mb-4">
                  <label htmlFor="password" className="form-label">Password</label>
                  <input
                    type="password"
                    id="password"
                    className="form-control mm-input"
                    placeholder="Your password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>
                <button type="submit" className="btn mm-btn-primary w-100 py-2" disabled={busy}>
                  {busy ? 'Logging in...' : 'Login'}
                </button>
              </form>

              <p className="text-center mt-4 mb-0 mm-muted">
                New to MealMate? <Link to="/register" className="mm-link">Create a free account</Link>
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
