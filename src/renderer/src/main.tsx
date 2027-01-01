import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { LoginScreen } from './components/LoginScreen'
import { isWeb } from './platform'
import { createRemoteApi } from './remoteApi'
import { isLoggedIn } from './session'
import { applyThemeMode, readThemeMode } from './theme'
import './styles/index.css'

// The app window gets its API from the preload script. A phone's browser has no
// preload, so there it's the same API over the network.
const remote = window.api ? null : createRemoteApi()
if (remote) window.api = remote.api

// Lets CSS tell macOS (traffic lights on the left) from Linux (controls on the right).
document.documentElement.dataset.platform = window.api.platform

// iOS slides the page up under its keyboard instead of shrinking it, which would
// push the header off screen. Follow the visible area ourselves.
if (isWeb() && window.visualViewport) {
  const viewport = window.visualViewport
  const follow = (): void => {
    if (viewport.scale !== 1) return
    document.documentElement.style.height = `${viewport.height}px`
    window.scrollTo(0, 0)
  }
  viewport.addEventListener('resize', follow)
  follow()
}

const root = createRoot(document.getElementById('root')!)

function showApp(): void {
  remote?.connect()
  root.render(
    <StrictMode>
      <App />
    </StrictMode>
  )
}

if (!remote) {
  showApp()
} else {
  applyThemeMode(readThemeMode())
  void isLoggedIn().then((loggedIn) => {
    if (loggedIn) showApp()
    else root.render(<LoginScreen onLoggedIn={showApp} />)
  })
}
