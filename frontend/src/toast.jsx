import { createContext, useCallback, useContext, useState } from 'react'

const ToastContext = createContext(null)

const ICONS = {
  success: 'bi-check-circle-fill',
  error: 'bi-x-circle-fill',
  warning: 'bi-exclamation-triangle-fill',
}

/* Small message that appears in the bottom-right corner for 3 seconds. */
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])

  const remove = useCallback((id) => {
    setToasts((list) => list.filter((t) => t.id !== id))
  }, [])

  const toast = useCallback(
    (message, type = 'success') => {
      const id = Date.now() + Math.random()
      setToasts((list) => [...list, { id, message, type }])
      setTimeout(() => remove(id), 3200)
    },
    [remove],
  )

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div className="mm-toast-wrap" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={'mm-toast-item mm-toast-' + t.type}>
            <i className={'bi ' + (ICONS[t.type] || ICONS.success)}></i>
            <span>{t.message}</span>
            <button type="button" onClick={() => remove(t.id)} aria-label="Close">
              <i className="bi bi-x"></i>
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  return useContext(ToastContext)
}
