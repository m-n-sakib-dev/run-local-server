import { app } from 'electron'
import { getAutoLaunchEnabled, setAutoLaunchEnabled } from './store'

/** macOS is the source of truth — the user may have toggled it in System Settings. */
export function syncAutoLaunchFromOs(): boolean {
  const enabled = app.getLoginItemSettings().openAtLogin
  if (enabled !== getAutoLaunchEnabled()) setAutoLaunchEnabled(enabled)
  return enabled
}

export function setAutoLaunch(enabled: boolean): boolean {
  app.setLoginItemSettings({ openAtLogin: enabled })
  setAutoLaunchEnabled(enabled)
  return enabled
}

/** True when macOS started the app at login rather than the user opening it. */
export function wasOpenedAtLogin(): boolean {
  return app.getLoginItemSettings().wasOpenedAtLogin === true
}
