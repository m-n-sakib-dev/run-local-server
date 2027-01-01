import { useCallback, useEffect, useRef, useState } from 'react'
import type { Project } from '@shared/types'
import { useAppState } from '../context/AppStateContext'
import { useUpdates } from '../hooks/useUpdates'
import { GearIcon, Logo, PlusIcon } from './icons'
import { SettingsModal } from './SettingsModal'
import { StatusDot } from './StatusBadge'

export function Sidebar({
  selectedId,
  onSelect,
  onAddProject,
  open,
  onClose
}: {
  selectedId: string | null
  onSelect: (id: string) => void
  onAddProject: () => void
  /** Phone only, where the sidebar slides in over the page. */
  open: boolean
  onClose: () => void
}): React.JSX.Element {
  const { projects, commandsOf, statusOf } = useAppState()
  const { width, startResize, resetWidth } = useResizableWidth()

  return (
    <>
      {open && (
        <div className="fixed inset-0 z-30 hidden bg-black/40 phone:block" onClick={onClose} />
      )}
      <aside
        className={`relative flex shrink-0 flex-col border-r border-border bg-raised phone:fixed phone:inset-y-0 phone:left-0 phone:z-40 phone:max-w-[85vw] phone:transition-[translate,visibility] phone:duration-200 ${
          open ? 'phone:translate-none' : 'phone:invisible phone:-translate-x-full'
        }`}
        style={{ width }}
      >
        {/* Drag the right edge to resize; double-click to reset. */}
        <div
          className="no-drag absolute inset-y-0 -right-1 z-10 w-2 cursor-col-resize transition-colors hover:bg-accent/30 phone:hidden"
          onPointerDown={startResize}
          onDoubleClick={resetWidth}
          title="Drag to resize"
        />
        {/* Left of this strip is where macOS puts the traffic lights, so the
            branding sits just below them. */}
        <div className="drag h-11 shrink-0 web:h-3" />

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
    </>
  )
}

const WIDTH_KEY = 'rls.sidebarWidth'
const DEFAULT_WIDTH = 260
const MIN_WIDTH = 200
const MAX_WIDTH = 520

const clampWidth = (value: number): number => Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, value))

/** Sidebar width that the user can drag, remembered between launches. */
function useResizableWidth(): {
  width: number
  startResize: (event: React.PointerEvent) => void
  resetWidth: () => void
} {
  const [width, setWidth] = useState(() => {
    const stored = Number(localStorage.getItem(WIDTH_KEY))
    return stored ? clampWidth(stored) : DEFAULT_WIDTH
  })
  const drag = useRef<{ startX: number; startWidth: number } | null>(null)

  useEffect(() => {
    localStorage.setItem(WIDTH_KEY, String(width))
  }, [width])

  const startResize = useCallback(
    (event: React.PointerEvent) => {
      event.preventDefault()
      drag.current = { startX: event.clientX, startWidth: width }
      document.body.style.cursor = 'col-resize'
      document.body.style.userSelect = 'none'

      const onMove = (move: PointerEvent): void => {
        if (!drag.current) return
        setWidth(clampWidth(drag.current.startWidth + move.clientX - drag.current.startX))
      }
      const onUp = (): void => {
        drag.current = null
        document.body.style.cursor = ''
        document.body.style.userSelect = ''
        window.removeEventListener('pointermove', onMove)
        window.removeEventListener('pointerup', onUp)
      }
      window.addEventListener('pointermove', onMove)
      window.addEventListener('pointerup', onUp)
    },
    [width]
  )

  return { width, startResize, resetWidth: () => setWidth(DEFAULT_WIDTH) }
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
      className={`mb-0.5 flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left transition-colors phone:py-3 ${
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
  const [open, setOpen] = useState(false)
  const updates = useUpdates()
  const updateReady = updates?.status.kind === 'available'

  return (
    <div className="border-t border-border px-2 py-2">
      <button
        onClick={() => setOpen(true)}
        className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-muted transition-colors hover:bg-hover hover:text-fg phone:py-3"
      >
        <GearIcon />
        <span className="flex-1 text-left">Settings</span>
        {updateReady && (
          <span className="flex items-center gap-1.5 text-[11px] text-accent">
            <span className="h-1.5 w-1.5 rounded-full bg-accent" />
            Update
          </span>
        )}
      </button>
      {open && <SettingsModal onClose={() => setOpen(false)} />}
    </div>
  )
}
