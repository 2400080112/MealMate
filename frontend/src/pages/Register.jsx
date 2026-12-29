import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth.jsx'
import { useToast } from '../toast.jsx'

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[A-Za-z]{2,}$/

export default function Register() {
  const { user, loading, register } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()

  const [form, setForm] = useState({ username: '', email: '', password: '', confirm: '' })
  const [errors, setErrors] = useState({})
  const [alert, setAlert] = useState('')
  const [busy, setBusy] = useState(false)

  if (!loading && user) return <Navigate to="/dashboard" replace />

  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value })

  const validate = () => {
    const next = {}
    if (form.username.trim().length < 3) next.username = 'Username must be at least 3 characters.'
    if (!EMAIL_RE.test(form.email.trim())) next.email = 'Enter a valid email address.'
    if (form.password.length < 6) next.password = 'Password must be at least 6 characters.'
    if (form.password !== form.confirm) next.confirm = 'Passwords do not match.'
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const submit = async (e) => {
    e.preventDefault()
    setAlert('')
    if (!validate()) return

    setBusy(true)
    try {
      await register({
        username: form.username.trim(),
        email: form.email.trim(),
        password: form.password,
      })
      toast('Account created. Welcome to MealMate!')
      navigate('/dashboard')
    } catch (err) {
      if (err.data && err.data.errors) setErrors(err.data.errors)
      setAlert(err.message)
    } finally {
      setBusy(false)
    }
  }

  const field = (name, label, type, placeholder, autoComplete) => (
    <div className="mb-3">
      <label htmlFor={name} className="form-label">{label}</label>
      <input
        type={type}
        id={name}
        className={'form-control mm-input' + (errors[name] ? ' is-invalid' : '')}
        placeholder={placeholder}
        autoComplete={autoComplete}
        value={form[name]}
        onChange={set(name)}
      />
      {errors[name] && <div className="invalid-feedback">{errors[name]}</div>}
    </div>
  )

  return (
    <section className="mm-auth-section">
      <div className="container">
        <div className="row justify-content-center">
          <div className="col-md-7 col-lg-5">
            <div className="mm-auth-card">
              <div className="mm-auth-icon"><i className="bi bi-person-plus"></i></div>
              <h2 className="text-center">Create your account</h2>
              <p className="text-center mm-muted mb-4">Free forever. Save recipes and plan your week.</p>

              {alert && <div className="alert alert-danger" role="alert">{alert}</div>}

              <form onSubmit={submit} noValidate>
                {field('username', 'Username', 'text', 'At least 3 characters', 'username')}
                {field('email', 'Email address', 'email', 'you@example.com', 'email')}
                {field('password', 'Password', 'password', 'At least 6 characters', 'new-password')}
                {field('confirm', 'Confirm password', 'password', 'Type the password again', 'new-password')}

                <button type="submit" className="btn mm-btn-primary w-100 py-2" disabled={busy}>
                  {busy ? 'Creating account...' : 'Create account'}
                </button>
              </form>

              <p className="text-center mt-4 mb-0 mm-muted">
                Already have an account? <Link to="/login" className="mm-link">Login here</Link>
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
