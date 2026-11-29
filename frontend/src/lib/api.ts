/**
 * Centralized RESPONDA API Client.
 * - Uses httpOnly cookie authentication (`credentials: 'include'`).
 * - Never reads or stores JWT tokens in localStorage.
 * - Attaches `X-CSRF-Token` from the `csrf_token` cookie on state-changing requests.
 */

export function getCsrfToken(): string | null {
  if (typeof document === 'undefined') return null
  const match = document.cookie
    .split('; ')
    .find((row) => row.startsWith('csrf_token='))
  if (!match) return null
  return decodeURIComponent(match.split('=').slice(1).join('='))
}

const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

export async function apiFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const method = (init.method || 'GET').toUpperCase()
  const headers = new Headers(init.headers || {})

  if (STATE_CHANGING_METHODS.has(method)) {
    const csrf = getCsrfToken()
    if (csrf && !headers.has('X-CSRF-Token')) {
      headers.set('X-CSRF-Token', csrf)
    }
  }

  return fetch(input, {
    ...init,
    headers,
    credentials: 'include',
  })
}
