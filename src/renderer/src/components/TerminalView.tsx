import { useEffect, useRef } from 'react'
import { FitAddon } from '@xterm/addon-fit'
import { WebLinksAddon } from '@xterm/addon-web-links'
import { Terminal } from '@xterm/xterm'
import '@xterm/xterm/css/xterm.css'
import { useThemeContext } from '../context/ThemeContext'
import { readTerminalTheme } from '../theme'

/** One xterm instance bound to one command's pty stream.
 *  Output is written straight into xterm — it never passes through React state,
 *  otherwise every log line would re-render the tree. */
export function TerminalView({ commandId }: { commandId: string }): React.JSX.Element {
  const hostRef = useRef<HTMLDivElement>(null)
  const termRef = useRef<Terminal | null>(null)
  const { resolved } = useThemeContext()

  useEffect(() => {
    const host = hostRef.current
    if (!host) return

    const term = new Terminal({
      fontFamily: "ui-monospace, 'SF Mono', Menlo, monospace",
      fontSize: 12,
      lineHeight: 1.35,
      cursorBlink: false,
      scrollback: 8000,
      theme: readTerminalTheme(),
      allowProposedApi: true
    })
    const fit = new FitAddon()
    term.loadAddon(fit)
    term.loadAddon(new WebLinksAddon())
    // Ctrl+C has to stay SIGINT, so copying is Ctrl+Shift+C as in any Linux
    // terminal. xterm has no binding for it, and unlike Cmd+C on macOS there is
    // no app menu on Linux to provide one. `code` keeps it layout-independent.
    term.attachCustomKeyEventHandler((event) => {
      if (!event.ctrlKey || !event.shiftKey || event.altKey || event.metaKey) return true
      if (event.code !== 'KeyC') return true
      event.preventDefault()
      if (event.type === 'keydown' && term.hasSelection()) {
        window.api.copyText(term.getSelection())
      }
      return false
    })
    term.open(host)
    termRef.current = term

    const applyFit = (): void => {
      // A hidden tab has no size; fitting then would compute nonsense.
      if (host.clientWidth === 0 || host.clientHeight === 0) return
      try {
        fit.fit()
        window.api.commands.resize(commandId, term.cols, term.rows)
      } catch {
        // The container can vanish mid-measure while switching projects.
      }
    }

    // Replay what the process already printed, then stream the rest. `seq` keeps
    // the two from overlapping if output lands while the buffer is in flight.
    let ready = false
    const pending: Array<{ data: string; seq: number }> = []

    const unsubscribe = window.api.onPtyData(commandId, (data, seq) => {
      if (!ready) {
        pending.push({ data, seq })
        return
      }
      term.write(data)
    })

    void window.api.commands.getBuffer(commandId).then(({ text, seq }) => {
      if (text) term.write(text)
      for (const chunk of pending) {
        if (chunk.seq > seq) term.write(chunk.data)
      }
      pending.length = 0
      ready = true
    })

    // Typing goes to the process, so Ctrl+C and interactive prompts work.
    const input = term.onData((data) => window.api.commands.write(commandId, data))

    const observer = new ResizeObserver(applyFit)
    observer.observe(host)
    applyFit()

    return () => {
      observer.disconnect()
      input.dispose()
      unsubscribe()
      term.dispose()
      termRef.current = null
    }
  }, [commandId])

  // Colours come from the same CSS variables as the rest of the UI.
  useEffect(() => {
    if (termRef.current) termRef.current.options.theme = readTerminalTheme()
  }, [resolved])

  // The padding around xterm has to carry the terminal's own background, or it
  // reads as a mismatched frame around the terminal in light mode.
  return (
    <div ref={hostRef} className="h-full w-full overflow-hidden bg-[var(--term-bg)] px-3 py-2" />
  )
}
