import { useEffect, useState } from 'react'
import type { Project } from '@shared/types'
import { useAppState } from '../context/AppStateContext'
import { useThemeContext } from '../context/ThemeContext'
import type { ThemeMode } from '../theme'
import { Logo, PlusIcon } from './icons'
import { StatusDot } from './StatusBadge'

const THEME_MODES: ThemeMode[] = ['system', 'light', 'dark']

export function Sidebar({
  selectedId,
  onSelect,
  onAddProject
}: {
  selectedId: string | null
  onSelect: (id: string) => void
  onAddProject: () => void
}): React.JSX.Element {
  const { projects, commandsOf, statusOf } = useAppState()

  return (
    <aside className="flex w-60 shrink-0 flex-col border-r border-border bg-raised">
      {/* Left of this strip is where macOS puts the traffic lights, so the
          branding sits just below them. */}
      <div className="drag h-11 shrink-0" />

      <div className="drag flex items-center gap-2 px-3 pb-3">
        <Logo className="h-[22px] w-[22px] shrink-0" />
        <span className="text-lg font-semibold">Server Manager</span>
      </div>

      <div className="flex items-center justify-between px-3 pb-2">
        <span className="text-[11px] font-semibold tracking-wide text-muted uppercase">
          Projects
        </span>
        <button className="icon-btn no-drag" onClick={onAddProject} title="New project">
          <PlusIcon />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-2 pb-2">
        {projects.length === 0 ? (
          <p className="px-2 py-6 text-center text-muted">No projects yet.</p>
        ) : (
          projects.map((project) => (
            <ProjectRow
              key={project.id}
              project={project}
              active={project.id === selectedId}
              running={
                commandsOf(project.id).filter((c) => statusOf(c.id).status === 'running').length
              }
              total={commandsOf(project.id).length}
              onSelect={() => onSelect(project.id)}
            />
          ))
        )}
      </nav>

      <SidebarFooter />
    </aside>
  )
}

function ProjectRow({
  project,
  active,
  running,
  total,
  onSelect
}: {
  project: Project
  active: boolean
  running: number
  total: number
  onSelect: () => void
}): React.JSX.Element {
  return (
    <button
      onClick={onSelect}
      className={`mb-0.5 flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left transition-colors ${
        active ? 'bg-accent text-accent-fg' : 'text-fg hover:bg-hover'
      }`}
    >
      <StatusDot status={running > 0 ? 'running' : 'idle'} />
      <span className="flex-1 truncate">{project.name}</span>
      {total > 0 && (
        <span className={active ? 'opacity-80' : 'text-muted'}>
          {running}/{total}
        </span>
      )}
    </button>
  )
}

function SidebarFooter(): React.JSX.Element {
  const { mode, setMode } = useThemeContext()
  const [autoLaunch, setAutoLaunch] = useState(false)

  useEffect(() => {
    void window.api.settings.getAutoLaunch().then(setAutoLaunch)
  }, [])

  const toggleAutoLaunch = async (): Promise<void> => {
    setAutoLaunch(await window.api.settings.setAutoLaunch(!autoLaunch))
  }

  return (
    <div className="space-y-3 border-t border-border px-3 py-3">
      <label className="flex cursor-pointer items-center justify-between gap-2">
        <span className="text-muted">Launch at login</span>
        <input
          type="checkbox"
          className="accent-[var(--accent)]"
          checked={autoLaunch}
          onChange={() => void toggleAutoLaunch()}
        />
      </label>

      <div className="flex gap-0.5 rounded-md border border-border p-0.5">
        {THEME_MODES.map((m) => (
          <button
            key={m}
            onClick={() => setMode(m)}
            className={`flex-1 rounded px-2 py-1 capitalize transition-colors ${
              mode === m ? 'bg-accent text-accent-fg' : 'text-muted hover:bg-hover hover:text-fg'
            }`}
          >
            {m}
          </button>
        ))}
      </div>
    </div>
  )
}
