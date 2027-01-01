import type { Command } from '@shared/types'
import { useAppState } from '../context/AppStateContext'
import { PencilIcon, PlayIcon, RestartIcon, StopIcon, TrashIcon } from './icons'
import { StatusBadge } from './StatusBadge'
import { TerminalView } from './TerminalView'

export function CommandPanel({
  command,
  onEdit
}: {
  command: Command
  onEdit: () => void
}): React.JSX.Element {
  const { statusOf, mutate } = useAppState()
  const state = statusOf(command.id)
  const busy = state.status === 'starting' || state.status === 'stopping'
  const live = state.status === 'running' || state.status === 'restarting'

  const remove = async (): Promise<void> => {
    if (!window.confirm(`Delete "${command.name}"? This stops it if it's running.`)) return
    await mutate(() => window.api.commands.remove(command.id))
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 border-b border-border px-4 py-2.5 phone:flex-col phone:items-stretch phone:gap-2 phone:px-3 phone:py-2">
        <div className="min-w-0 flex-1 phone:flex-none">
          <div className="flex items-center gap-2">
            <span className="font-medium">{command.name}</span>
            <StatusBadge status={state.status} pid={state.pid} />
            {command.autoStart && (
              <span
                className="rounded border border-border px-1.5 text-[11px] text-muted"
                title="Starts automatically when Server Manager opens"
              >
                auto-start
              </span>
            )}
          </div>
          <p className="mt-0.5 truncate font-mono text-muted">{command.command}</p>
        </div>

        <div className="flex items-center gap-1">
          <button
            className="btn-primary phone:h-10 phone:flex-1"
            disabled={live || busy}
            onClick={() => void window.api.commands.start(command.id)}
          >
            <PlayIcon className="h-3 w-3" />
            Start
          </button>
          <button
            className="icon-btn"
            title="Stop"
            disabled={!live || busy}
            onClick={() => void window.api.commands.stop(command.id)}
          >
            <StopIcon />
          </button>
          <button
            className="icon-btn"
            title="Restart"
            disabled={busy}
            onClick={() => void window.api.commands.restart(command.id)}
          >
            <RestartIcon />
          </button>
          <span className="mx-1 h-5 w-px bg-border" />
          <button className="icon-btn" title="Edit command" onClick={onEdit}>
            <PencilIcon />
          </button>
          <button className="icon-btn" title="Delete command" onClick={() => void remove()}>
            <TrashIcon />
          </button>
        </div>
      </div>

      <div className="min-h-0 flex-1 bg-[var(--term-bg)]">
        <TerminalView commandId={command.id} />
      </div>
    </div>
  )
}
