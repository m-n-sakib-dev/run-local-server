import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode
} from 'react'
import { useReconnects } from '../hooks/useReconnects'
import type { AppSnapshot } from '@shared/api'
import type { Command, CommandRuntimeState, Project } from '@shared/types'

interface AppStateValue {
  projects: Project[]
  commands: Command[]
  /** Live process state per command id. Status events are rare, so this can
   *  safely live in context — pty output never does. */
  runtime: Record<string, CommandRuntimeState>
  loaded: boolean
  commandsOf: (projectId: string) => Command[]
  statusOf: (commandId: string) => CommandRuntimeState
  /** Runs a mutation that returns a fresh snapshot and applies it. */
  mutate: (action: () => Promise<AppSnapshot>) => Promise<void>
}

const AppStateContext = createContext<AppStateValue | null>(null)

export function AppStateProvider({ children }: { children: ReactNode }): React.JSX.Element {
  const [snapshot, setSnapshot] = useState<AppSnapshot>({ projects: [], commands: [] })
  const [runtime, setRuntime] = useState<Record<string, CommandRuntimeState>>({})
  const [loaded, setLoaded] = useState(false)
  const reconnects = useReconnects()

  useEffect(() => {
    let active = true
    void (async () => {
      const [state, statuses] = await Promise.all([
        window.api.loadState(),
        window.api.commands.getAllRuntimeStatus()
      ])
      if (!active) return
      setSnapshot(state)
      setRuntime(statuses)
      setLoaded(true)
    })().catch((error) => console.error('Could not load state:', error))

    // Resubscribe on mount so a reopened window reflects what's actually running.
    const unsubscribe = window.api.onStatusChanged((state) => {
      setRuntime((prev) => ({ ...prev, [state.commandId]: state }))
    })

    // Edits can come from another device, not just from this window.
    const unsubscribeState = window.api.onStateChanged(setSnapshot)

    return () => {
      active = false
      unsubscribe()
      unsubscribeState()
    }
  }, [reconnects])

  const mutate = useCallback(async (action: () => Promise<AppSnapshot>) => {
    setSnapshot(await action())
  }, [])

  const value = useMemo<AppStateValue>(
    () => ({
      projects: snapshot.projects,
      commands: snapshot.commands,
      runtime,
      loaded,
      commandsOf: (projectId) => snapshot.commands.filter((c) => c.projectId === projectId),
      statusOf: (commandId) => runtime[commandId] ?? { commandId, status: 'idle' },
      mutate
    }),
    [snapshot, runtime, loaded, mutate]
  )

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>
}

export function useAppState(): AppStateValue {
  const value = useContext(AppStateContext)
  if (!value) throw new Error('useAppState must be used inside AppStateProvider')
  return value
}
