import { useEffect } from 'react'

/* Simple dialog (no Bootstrap JS needed). */
export default function Modal({ open, title, onClose, children, footer }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="mm-overlay" onMouseDown={onClose}>
      <div className="mm-dialog" onMouseDown={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <div className="mm-dialog-head">
          <h5>{title}</h5>
          <button type="button" className="mm-dialog-x" onClick={onClose} aria-label="Close">
            <i className="bi bi-x-lg"></i>
          </button>
        </div>
        <div className="mm-dialog-body">{children}</div>
        {footer && <div className="mm-dialog-foot">{footer}</div>}
      </div>
    </div>
  )
}
