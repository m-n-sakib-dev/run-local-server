// The phone's login. Kept in localStorage rather than a cookie because cookies are
// shared between ports, and dev servers on the same PC would receive it too.

const TOKEN_KEY = 'rls.session'

export const readToken = (): string => localStorage.getItem(TOKEN_KEY) ?? ''

/** False only when the PC says so; a network hiccup isn't a reason to log out. */
export async function isLoggedIn(): Promise<boolean> {
  if (!readToken()) return false
  try {
    const response = await fetch('/session', {
      headers: { authorization: `Bearer ${readToken()}` }
    })
    return response.status !== 401
  } catch {
    return true
  }
}

/** Resolves with an error message, or null once logged in. */
export async function logIn(username: string, password: string): Promise<string | null> {
  try {
    const response = await fetch('/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ username, password })
    })
    if (response.ok) {
      const { token } = (await response.json()) as { token: string }
      localStorage.setItem(TOKEN_KEY, token)
      return null
    }
    if (response.status === 429) return 'Too many tries. Wait 30 seconds and try again.'
    if (response.status === 401) return 'Wrong username or password.'
    return 'Something went wrong on the PC. Try again.'
  } catch {
    return "Can't reach your PC. Check that it's on and Tailscale is connected."
  }
}
