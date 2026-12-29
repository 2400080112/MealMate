/* Small wrapper around fetch() used by every page.
   - always sends/receives JSON
   - sends the session cookie (credentials: same-origin)
   - throws an Error with .status and .data when the response is not OK
   - on 401 (session expired) it fires a "mm:unauthorized" event so the app can
     send the user back to the login page. */

export async function api(url, options = {}) {
  const opts = {
    method: options.method || 'GET',
    credentials: 'same-origin',
    headers: { Accept: 'application/json' },
  }

  if (options.body !== undefined) {
    opts.headers['Content-Type'] = 'application/json'
    opts.body = typeof options.body === 'string' ? options.body : JSON.stringify(options.body)
  }

  const res = await fetch(url, opts)

  let data = null
  try {
    data = await res.json()
  } catch {
    data = null
  }

  if (!res.ok) {
    const err = new Error((data && data.error) || 'Something went wrong (HTTP ' + res.status + ')')
    err.status = res.status
    err.data = data

    if (res.status === 401 && !url.startsWith('/api/login') && !url.startsWith('/api/me')) {
      window.dispatchEvent(new CustomEvent('mm:unauthorized'))
    }
    throw err
  }

  return data
}

/* 0 -> "0 min", 95 -> "1 h 35 min" */
export function formatTime(minutes) {
  const m = Number(minutes) || 0
  if (m < 60) return m + ' min'
  const h = Math.floor(m / 60)
  const rest = m % 60
  return rest ? h + ' h ' + rest + ' min' : h + ' h'
}

/* "2025-12-29" -> Date (local, no UTC surprises) */
export function parseISO(text) {
  const [y, m, d] = String(text).split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function toISO(date) {
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return date.getFullYear() + '-' + m + '-' + d
}

export function addDays(date, days) {
  const copy = new Date(date)
  copy.setDate(copy.getDate() + days)
  return copy
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export function prettyDate(date) {
  return date.getDate() + ' ' + MONTHS[date.getMonth()]
}

export const IMG_FALLBACK = '/static/images/fallback.svg'
