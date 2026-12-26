/**
 * Login session helpers.
 *
 * The login response (including its `token`) is stored under "user" in
 * localStorage ("remember me") or sessionStorage. Every backend call except
 * login/register must send `Authorization: Bearer <token>`.
 */

export interface StoredUser {
  id: number | string
  name?: string
  email: string
  role?: string
  token: string
}

const STORAGE_KEY = 'user'

export function getStoredUser(): StoredUser | null {
  if (typeof window === 'undefined') return null
  const raw = localStorage.getItem(STORAGE_KEY) ?? sessionStorage.getItem(STORAGE_KEY)
  if (!raw) return null
  try {
    const user = JSON.parse(raw)
    // Sessions saved before login tokens existed are treated as logged out
    if (!user?.email || !user?.token) return null
    return user as StoredUser
  } catch {
    return null
  }
}

export function getUserEmail(): string {
  return getStoredUser()?.email ?? ''
}

export function getToken(): string | null {
  return getStoredUser()?.token ?? null
}

export function clearSession(): void {
  if (typeof window === 'undefined') return
  localStorage.removeItem(STORAGE_KEY)
  sessionStorage.removeItem(STORAGE_KEY)
}

/** Clear the session and send the user to the login page, which explains why when it ran out. */
export function redirectToLogin(ended = false): void {
  clearSession()
  if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
    window.location.href = ended ? '/login?ended=1' : '/login'
  }
}
