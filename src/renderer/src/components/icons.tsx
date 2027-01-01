type IconProps = { className?: string }

const base = 'h-4 w-4'

/** The app icon, redrawn as SVG so it stays crisp at any size.
 *  Geometry mirrors build/icon.png — keep the two in sync if either changes. */
export function Logo({ className = 'h-5 w-5' }: IconProps): React.JSX.Element {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <defs>
        <linearGradient id="rls-logo-gradient" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#4a7bff" />
          <stop offset="1" stopColor="#2f5ede" />
        </linearGradient>
      </defs>
      <rect x="2.2" y="2.2" width="19.6" height="19.6" rx="4.6" fill="url(#rls-logo-gradient)" />
      <path
        d="M7.2 8.4 10.1 12l-2.9 3.6M13.2 15.8h4.3"
        fill="none"
        stroke="#fff"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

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

export function GearIcon({ className = base }: IconProps): React.JSX.Element {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      <circle cx="8" cy="8" r="2" />
      <path d="M8 1.8v1.6M8 12.6v1.6M14.2 8h-1.6M3.4 8H1.8M12.4 3.6l-1.1 1.1M4.7 11.3l-1.1 1.1M12.4 12.4l-1.1-1.1M4.7 4.7 3.6 3.6" />
    </svg>
  )
}

export function MenuIcon({ className = base }: IconProps): React.JSX.Element {
  return (
    <svg viewBox="0 0 16 16" className={className} aria-hidden>
      <path
        d="M2.5 4h11M2.5 8h11M2.5 12h11"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  )
}
