type IconProps = { className?: string }

const base = 'h-4 w-4'

export function PlayIcon({ className = base }: IconProps): React.JSX.Element {
  return (
    <svg viewBox="0 0 16 16" fill="currentColor" className={className} aria-hidden>
      <path d="M4.5 3.2v9.6c0 .5.5.8.9.6l7.4-4.8c.4-.2.4-.8 0-1L5.4 2.6c-.4-.2-.9.1-.9.6Z" />
    </svg>
  )
}

export function StopIcon({ className = base }: IconProps): React.JSX.Element {
  return (
    <svg viewBox="0 0 16 16" fill="currentColor" className={className} aria-hidden>
      <rect x="4" y="4" width="8" height="8" rx="1.5" />
    </svg>
  )
}

export function RestartIcon({ className = base }: IconProps): React.JSX.Element {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      className={className}
      aria-hidden
    >
      <path d="M13 8a5 5 0 1 1-1.6-3.7" />
      <path d="M13.2 2.4v2.9h-2.9" />
    </svg>
  )
}

export function PlusIcon({ className = base }: IconProps): React.JSX.Element {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      className={className}
      aria-hidden
    >
      <path d="M8 3.5v9M3.5 8h9" />
    </svg>
  )
}

export function PencilIcon({ className = base }: IconProps): React.JSX.Element {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      <path d="M11.2 2.6 13.4 4.8 5.7 12.5l-3 .8.8-3 7.7-7.7Z" />
    </svg>
  )
}

export function TrashIcon({ className = base }: IconProps): React.JSX.Element {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      className={className}
      aria-hidden
    >
      <path d="M3.5 4.5h9M6.5 4.5V3h3v1.5M5 4.5l.6 8h4.8l.6-8" />
    </svg>
  )
}

export function FolderIcon({ className = base }: IconProps): React.JSX.Element {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      <path d="M2.2 12.2V4a.8.8 0 0 1 .8-.8h3l1.4 1.6h4.8a.8.8 0 0 1 .8.8v6.6a.8.8 0 0 1-.8.8H3a.8.8 0 0 1-.8-.8Z" />
    </svg>
  )
}

export function TerminalIcon({ className = base }: IconProps): React.JSX.Element {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      <path d="M4 5.5 6.6 8 4 10.5M8.4 11h3.6" />
    </svg>
  )
}
