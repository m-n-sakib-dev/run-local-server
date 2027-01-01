import { useEffect, type ReactNode } from 'react'
import { isWeb } from '../platform'

export function Modal({
  title,
  onClose,
  wide = false,
  children
}: {
  title: string
  onClose: () => void
  /** For content-heavy dialogs such as Settings. */
  wide?: boolean
  children: ReactNode
}): React.JSX.Element {
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-6 phone:p-3"
      onMouseDown={onClose}
    >
      <div
        className={`w-full ${wide ? 'max-w-xl' : 'max-w-md'} rounded-xl border border-border bg-raised shadow-[var(--shadow-panel)]`}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <h2 className="border-b border-border px-5 py-3 font-semibold">{title}</h2>
        <div className="max-h-[75vh] overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </div>
  )
}

export function DirectoryField({
  value,
  placeholder,
  onChange
}: {
  value: string
  placeholder: string
  onChange: (value: string) => void
}): React.JSX.Element {
  return (
    <div className="flex gap-2">
      <input
        className="input font-mono"
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        spellCheck={false}
      />
      {/* The folder picker would open on the PC's screen, not the phone's. */}
      {!isWeb() && (
        <button
          type="button"
          className="btn-ghost shrink-0"
          onClick={async () => {
            const picked = await window.api.selectDirectory()
            if (picked) onChange(picked)
          }}
        >
          Browse…
        </button>
      )}
    </div>
  )
}
