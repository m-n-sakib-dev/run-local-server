import { createContext, useContext, type ReactNode } from 'react'
import { useTheme } from '../hooks/useTheme'
import type { ThemeMode } from '../theme'

interface ThemeValue {
  mode: ThemeMode
  resolved: 'light' | 'dark'
  setMode: (mode: ThemeMode) => void
}

const ThemeContext = createContext<ThemeValue | null>(null)

export function ThemeProvider({ children }: { children: ReactNode }): React.JSX.Element {
  const theme = useTheme()
  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>
}

export function useThemeContext(): ThemeValue {
  const value = useContext(ThemeContext)
  if (!value) throw new Error('useThemeContext must be used inside ThemeProvider')
  return value
}
