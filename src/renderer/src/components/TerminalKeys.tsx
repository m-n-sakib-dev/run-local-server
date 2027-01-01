import { useState, type ReactNode } from 'react'

const KEYS: Array<{ label: string; data: string }> = [
  { label: 'Ctrl+C', data: '\x03' },
  { label: '↑', data: '\x1b[A' },
  { label: '↓', data: '\x1b[B' },
  { label: 'Tab', data: '\t' },
  { label: 'Esc', data: '\x1b' }
]

/** Phone only: a line to type into, plus the keys a phone keyboard lacks. Typing
 *  straight into xterm is unreliable with autocorrecting on-screen keyboards. */
export function TerminalKeys({
  onSend,
  onCopy,
  onFit
}: {
  onSend: (data: string) => void
  onCopy: () => void
  onFit: () => void
}): React.JSX.Element {
  const [text, setText] = useState('')

  return (
    <div className="shrink-0 border-t border-border bg-raised">
      <div className="flex gap-1.5 overflow-x-auto px-2 pt-2 [scrollbar-width:none]">
        {KEYS.map(({ label, data }) => (
          <Key key={label} onPress={() => onSend(data)}>
            {label}
          </Key>
        ))}
        <span className="mx-0.5 w-px shrink-0 bg-border" />
        <Key onPress={onCopy}>Copy</Key>
        <Key onPress={onFit}>Fit</Key>
      </div>
      <form
        className="flex gap-2 p-2"
        onSubmit={(event) => {
          event.preventDefault()
          // An empty line is still Enter, e.g. to accept a prompt's default.
          onSend(`${text}\r`)
          setText('')
        }}
      >
        <input
          className="input font-mono"
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="Type to the terminal…"
          autoCapitalize="off"
          autoCorrect="off"
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="send"
        />
        <button className="btn-primary shrink-0" onMouseDown={(event) => event.preventDefault()}>
          Send
        </button>
      </form>
    </div>
  )
}

function Key({
  onPress,
  children
}: {
  onPress: () => void
  children: ReactNode
}): React.JSX.Element {
  return (
    <button
      type="button"
      className="btn-ghost h-9 min-w-10 shrink-0 px-2.5 font-mono active:bg-hover"
      onMouseDown={(event) => event.preventDefault()}
      onClick={onPress}
    >
      {children}
    </button>
  )
}
