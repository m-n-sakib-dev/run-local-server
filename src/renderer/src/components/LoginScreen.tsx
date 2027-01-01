import { useState } from 'react'
import { logIn } from '../session'
import { Logo } from './icons'

/** Phone only: shown until the browser has a valid login. */
export function LoginScreen({ onLoggedIn }: { onLoggedIn: () => void }): React.JSX.Element {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (event: React.FormEvent): Promise<void> => {
    event.preventDefault()
    setBusy(true)
    const problem = await logIn(username, password)
    setBusy(false)
    setError(problem)
    if (!problem) onLoggedIn()
  }

  return (
    <div className="flex h-full items-center justify-center overflow-y-auto bg-surface p-5 text-fg">
      <form className="w-full max-w-sm space-y-4" onSubmit={(event) => void submit(event)}>
        <div className="flex items-center gap-3 pb-2">
          <Logo className="h-9 w-9" />
          <h1 className="text-lg font-semibold">Server Manager</h1>
        </div>
        <label className="block">
          <span className="label">Username</span>
          <input
            className="input"
            name="username"
            autoComplete="username"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            value={username}
            onChange={(event) => setUsername(event.target.value)}
          />
        </label>
        <label className="block">
          <span className="label">Password</span>
          <input
            className="input"
            type="password"
            name="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>
        {error && <p className="text-danger">{error}</p>}
        <button className="btn-primary h-11 w-full" disabled={busy || !username || !password}>
          {busy ? 'Logging in…' : 'Log in'}
        </button>
      </form>
    </div>
  )
}
