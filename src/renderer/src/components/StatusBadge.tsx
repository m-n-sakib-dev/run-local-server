import type { CommandRuntimeStatus } from '@shared/types'

const LABEL: Record<CommandRuntimeStatus, string> = {
  idle: 'Not started',
  starting: 'Starting',
  running: 'Running',
  stopping: 'Stopping',
  restarting: 'Restarting',
  stopped: 'Stopped',
  crashed: 'Exited'
}

const DOT: Record<CommandRuntimeStatus, string> = {
  idle: 'bg-neutral',
  starting: 'bg-warning',
  running: 'bg-success',
  stopping: 'bg-warning',
  restarting: 'bg-warning',
  stopped: 'bg-neutral',
  crashed: 'bg-danger'
}

const PULSING: CommandRuntimeStatus[] = ['starting', 'stopping', 'restarting']

export function StatusDot({ status }: { status: CommandRuntimeStatus }): React.JSX.Element {
  return (
    <span
      className={`inline-block h-2 w-2 shrink-0 rounded-full ${DOT[status]} ${
        PULSING.includes(status) ? 'animate-pulse' : ''
      }`}
    />
  )
}

export function StatusBadge({
  status,
  pid
}: {
  status: CommandRuntimeStatus
  pid?: number
}): React.JSX.Element {
  return (
    <span className="inline-flex items-center gap-1.5 text-muted">
      <StatusDot status={status} />
      {LABEL[status]}
      {pid && status === 'running' ? <span className="opacity-60">· pid {pid}</span> : null}
    </span>
  )
}
