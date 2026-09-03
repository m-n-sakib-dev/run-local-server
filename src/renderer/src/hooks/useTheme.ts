import { useCallback, useEffect, useState } from 'react'
import { applyThemeMode, readThemeMode, watchSystemTheme, type ThemeMode } from '../theme'

export function useTheme(): {
  mode: ThemeMode
  resolved: 'light' | 'dark'
  setMode: (mode: ThemeMode) => void
} {
  const [mode, setModeState] = useState<ThemeMode>(readThemeMode)
  const [resolved, setResolved] = useState<'light' | 'dark'>(() => applyThemeMode(readThemeMode()))

  const setMode = useCallback((next: ThemeMode) => {
    setModeState(next)
    setResolved(applyThemeMode(next))
  }, [])

  useEffect(() => {
    if (mode !== 'system') return
    return watchSystemTheme(() => setResolved(applyThemeMode('system')))
  }, [mode])

  return { mode, resolved, setMode }
}
