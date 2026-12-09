import type { ThemeMode } from '@shared/types'

export type { ThemeMode }

const STORAGE_KEY = 'rls.theme'
const darkQuery = () => window.matchMedia('(prefers-color-scheme: dark)')

export function readThemeMode(): ThemeMode {
  const stored = localStorage.getItem(STORAGE_KEY)
  return stored === 'light' || stored === 'dark' || stored === 'system' ? stored : 'system'
}

export function resolveTheme(mode: ThemeMode): 'light' | 'dark' {
  if (mode !== 'system') return mode
  return darkQuery().matches ? 'dark' : 'light'
}

/** Writes data-theme on <html>; every colour token in styles/index.css keys off it. */
export function applyThemeMode(mode: ThemeMode): 'light' | 'dark' {
  const resolved = resolveTheme(mode)
  document.documentElement.setAttribute('data-theme', resolved)
  localStorage.setItem(STORAGE_KEY, mode)
  // Title-bar colours come from the same tokens as everything else.
  const style = getComputedStyle(document.documentElement)
  window.api.setTheme(mode, {
    color: style.getPropertyValue('--surface').trim(),
    symbolColor: style.getPropertyValue('--text').trim()
  })
  return resolved
}

/** Re-applies the theme when the OS flips, but only while following the system. */
export function watchSystemTheme(onChange: () => void): () => void {
  const query = darkQuery()
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}

/** Terminal colours come from the same CSS variables, so the palette stays in one file. */
export function readTerminalTheme(): {
  background: string
  foreground: string
  cursor: string
  selectionBackground: string
} {
  const style = getComputedStyle(document.documentElement)
  const read = (name: string, fallback: string) => style.getPropertyValue(name).trim() || fallback
  return {
    background: read('--term-bg', '#0b0d10'),
    foreground: read('--term-fg', '#e6e9ef'),
    cursor: read('--term-cursor', '#5b86ff'),
    selectionBackground: read('--term-selection', '#5b86ff33')
  }
}
