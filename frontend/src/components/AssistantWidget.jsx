import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, formatTime, IMG_FALLBACK } from '../api.js'

const WELCOME = {
  reply:
    "Hi! I'm the MealMate assistant. Tell me what is in your kitchen, ask for a quick meal, " +
    "or check your week's calories - I will look it up for you.",
  suggestions: [
    'What can I cook with paneer?',
    'Quick breakfast under 20 minutes',
    'How many calories this week?',
  ],
  recipes: [],
  links: [],
}

/* Floating chat widget - talks to POST /api/assistant/chat (the Java AI agent). */
export default function AssistantWidget() {
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState([{ role: 'assistant', ...WELCOME }])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const endRef = useRef(null)

  useEffect(() => {
    if (open && endRef.current) {
      endRef.current.scrollIntoView({ behavior: 'smooth' })
    }
  }, [messages, open])

  const send = async (text) => {
    const message = (text === undefined ? input : text).trim()
    if (!message || busy) return

    setInput('')
    setMessages((list) => [...list, { role: 'user', text: message }])
    setBusy(true)

    try {
      const data = await api('/api/assistant/chat', { method: 'POST', body: { message } })
      setMessages((list) => [...list, { role: 'assistant', ...data }])
    } catch (err) {
      setMessages((list) => [
        ...list,
        { role: 'assistant', reply: 'Sorry, I could not answer that: ' + err.message, suggestions: [], recipes: [], links: [] },
      ])
    } finally {
      setBusy(false)
    }
  }

  const onSubmit = (e) => {
    e.preventDefault()
    send()
  }

  return (
    <>
      <button
        type="button"
        className="mm-assistant-fab"
        onClick={() => setOpen((v) => !v)}
        aria-label="Open the MealMate assistant"
      >
        <i className={'bi ' + (open ? 'bi-x-lg' : 'bi-stars')}></i>
        {!open && <span className="mm-assistant-fab-label">Ask AI</span>}
      </button>

      {open && (
        <div className="mm-assistant-panel" role="dialog" aria-label="MealMate assistant">
          <div className="mm-assistant-head">
            <div>
              <strong><i className="bi bi-stars"></i> MealMate Assistant</strong>
              <small>Recipes · meal plan · nutrition · shopping</small>
            </div>
            <button type="button" className="mm-assistant-close" onClick={() => setOpen(false)} aria-label="Close">
              <i className="bi bi-x-lg"></i>
            </button>
          </div>

          <div className="mm-assistant-body">
            {messages.map((m, index) => (
              <div key={index} className={'mm-assistant-msg ' + (m.role === 'user' ? 'is-user' : 'is-bot')}>
                {m.role === 'user' ? (
                  <p>{m.text}</p>
                ) : (
                  <>
                    <p>{m.reply}</p>

                    {m.recipes && m.recipes.length > 0 && (
                      <div className="mm-assistant-cards">
                        {m.recipes.map((r) => (
                          <Link className="mm-assistant-card" to={'/recipes/' + r.id} key={r.id} onClick={() => setOpen(false)}>
                            <img
                              src={r.image_url || IMG_FALLBACK}
                              alt={r.title}
                              onError={(e) => {
                                e.currentTarget.onerror = null
                                e.currentTarget.src = IMG_FALLBACK
                              }}
                            />
                            <span className="mm-assistant-card-text">
                              <strong>{r.title}</strong>
                              <small>
                                {r.category} · {formatTime(r.total_time)}
                                {r.match_percent ? ' · ' + r.match_percent + '% match' : ''}
                              </small>
                            </span>
                          </Link>
                        ))}
                      </div>
                    )}

                    {m.links && m.links.length > 0 && (
                      <div className="mm-assistant-links">
                        {m.links.map((l) => (
                          <Link key={l.href} to={l.href} className="mm-assistant-link" onClick={() => setOpen(false)}>
                            {l.label} <i className="bi bi-arrow-right"></i>
                          </Link>
                        ))}
                      </div>
                    )}

                    {m.suggestions && m.suggestions.length > 0 && (
                      <div className="mm-assistant-chips">
                        {m.suggestions.map((s) => (
                          <button type="button" key={s} onClick={() => send(s)} disabled={busy}>
                            {s}
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            ))}

            {busy && (
              <div className="mm-assistant-msg is-bot">
                <p className="mm-assistant-thinking">
                  <span className="spinner-border spinner-border-sm"></span> Thinking...
                </p>
              </div>
            )}

            <div ref={endRef} />
          </div>

          <form className="mm-assistant-form" onSubmit={onSubmit}>
            <input
              type="text"
              className="form-control mm-input"
              placeholder="Ask me anything about MealMate..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={busy}
              aria-label="Message"
            />
            <button type="submit" className="btn mm-btn-primary" disabled={busy || !input.trim()}>
              <i className="bi bi-send"></i>
            </button>
          </form>
        </div>
      )}
    </>
  )
}
