import { useEffect, useState } from 'react'
import type { Command, Project } from '@shared/types'
import { useAppState } from '../context/AppStateContext'
import { CommandFormModal } from './CommandFormModal'
import { CommandPanel } from './CommandPanel'
import { MenuButton } from './MenuButton'
import { ProjectFormModal } from './ProjectFormModal'
import { FolderIcon, PencilIcon, PlayIcon, PlusIcon, TrashIcon } from './icons'
import { StatusDot } from './StatusBadge'

export function ProjectDetail({
  project,
  onOpenMenu
}: {
  project: Project
  onOpenMenu: () => void
}): React.JSX.Element {
  const { commandsOf, statusOf, mutate } = useAppState()
  const commands = commandsOf(project.id)

  const [activeId, setActiveId] = useState<string | null>(commands[0]?.id ?? null)
  const [editingProject, setEditingProject] = useState(false)
  const [commandForm, setCommandForm] = useState<{ command?: Command } | null>(null)

  // Keep a valid tab selected as commands are added or removed.
  useEffect(() => {
    if (commands.length === 0) {
      if (activeId !== null) setActiveId(null)
    } else if (!commands.some((c) => c.id === activeId)) {
      setActiveId(commands[0].id)
    }
  }, [commands, activeId])

  const startAll = (): void => {
    // A renderer-side loop, so the main process needs no batch endpoint.
    for (const command of commands) void window.api.commands.start(command.id)
  }

  const removeProject = async (): Promise<void> => {
    if (!window.confirm(`Delete "${project.name}" and its ${commands.length} command(s)?`)) return
    await mutate(() => window.api.projects.remove(project.id))
  }

  return (
    <section className="flex min-w-0 flex-1 flex-col">
      <header className="drag titlebar-inset-right flex items-center gap-3 border-b border-border px-5 pt-3 pb-3 phone:gap-2 phone:px-2 phone:py-2">
        <MenuButton onClick={onOpenMenu} />
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[15px] font-semibold">{project.name}</h1>
          {project.cwd && (
            <p className="mt-0.5 flex items-center gap-1.5 truncate font-mono text-muted">
              <FolderIcon className="h-3.5 w-3.5 shrink-0" />
              {project.cwd}
            </p>
          )}
        </div>

        <div className="no-drag flex items-center gap-1">
          <button
            className="btn-ghost phone:h-10"
            title="Start all"
            onClick={startAll}
            disabled={commands.length === 0}
          >
            <PlayIcon className="h-3 w-3" />
            <span className="phone:hidden">Start all</span>
            <span className="hidden phone:inline">All</span>
          </button>
          <button
            className="btn-primary phone:h-10"
            title="New command"
            onClick={() => setCommandForm({})}
          >
            <PlusIcon className="h-3.5 w-3.5" />
            <span className="phone:hidden">Command</span>
          </button>
          <span className="mx-1 h-5 w-px bg-border phone:hidden" />
          <button
            className="icon-btn"
            title="Edit project"
            onClick={() => setEditingProject(true)}
          >
            <PencilIcon />
          </button>
          <button className="icon-btn" title="Delete project" onClick={() => void removeProject()}>
            <TrashIcon />
          </button>
        </div>
      </header>

      {commands.length === 0 ? (
        <EmptyCommands onAdd={() => setCommandForm({})} />
      ) : (
        <>
          <div className="flex gap-1 overflow-x-auto border-b border-border px-3 py-1.5">
            {commands.map((command) => (
              <button
                key={command.id}
                onClick={() => setActiveId(command.id)}
                className={`flex shrink-0 items-center gap-1.5 rounded-md px-3 py-1.5 transition-colors phone:py-2.5 ${
                  command.id === activeId ? 'bg-hover text-fg' : 'text-muted hover:text-fg'
                }`}
              >
                <StatusDot status={statusOf(command.id).status} />
                {command.name}
              </button>
            ))}
          </div>

          {/* Panels stay mounted and are hidden with CSS, so switching tabs
              never tears down a terminal or loses its scrollback. */}
          <div className="relative min-h-0 flex-1">
            {commands.map((command) => (
              <div
                key={command.id}
                className={`absolute inset-0 ${command.id === activeId ? '' : 'hidden'}`}
              >
                <CommandPanel command={command} onEdit={() => setCommandForm({ command })} />
              </div>
            ))}
          </div>
        </>
      )}

      {editingProject && (
        <ProjectFormModal project={project} onClose={() => setEditingProject(false)} />
      )}
      {commandForm && (
        <CommandFormModal
          projectId={project.id}
          command={commandForm.command}
          onClose={() => setCommandForm(null)}
        />
      )}
    </section>
  )
}

function EmptyCommands({ onAdd }: { onAdd: () => void }): React.JSX.Element {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 text-muted">
      <p>No commands yet — add the ones you normally type in a terminal.</p>
      <button className="btn-primary" onClick={onAdd}>
        <PlusIcon className="h-3.5 w-3.5" />
        Add command
      </button>
    </div>
  )
}
