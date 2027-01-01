import { useEffect, useRef } from 'react'
import { FitAddon } from '@xterm/addon-fit'
import { WebLinksAddon } from '@xterm/addon-web-links'
import { Terminal } from '@xterm/xterm'
import '@xterm/xterm/css/xterm.css'
import { useReconnects } from '../hooks/useReconnects'
import { useThemeContext } from '../context/ThemeContext'
import { isWeb } from '../platform'
import { attachTouchScroll } from '../touchScroll'
import { readTerminalTheme } from '../theme'
import { TerminalKeys } from './TerminalKeys'

/** One xterm instance bound to one command's pty stream.
 *  Output is written straight into xterm — it never passes through React state,
 *  otherwise every log line would re-render the tree. */
export function TerminalView({ commandId }: { commandId: string }): React.JSX.Element {
  const hostRef = useRef<HTMLDivElement>(null)
  const termRef = useRef<Terminal | null>(null)
  const { resolved } = useThemeContext()
  const reconnects = useReconnects()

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
    const web = isWeb()
    // TerminalKeys does the typing on a phone; tapping the output to scroll or
    // read it shouldn't pop the keyboard up.
    if (web && term.textarea) term.textarea.inputMode = 'none'
    const detachTouch = web ? attachTouchScroll(host, term) : undefined

    const applyFit = (): void => {
      // A hidden tab has no size; fitting then would compute nonsense.
      if (host.clientWidth === 0 || host.clientHeight === 0) return
      try {
        fit.fit()
        // The process has one size and the PC owns it. A phone just wraps the
        // output to its own width, unless asked to take over (Fit).
        if (!web) window.api.commands.resize(commandId, term.cols, term.rows)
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

    window.api.commands
      .getBuffer(commandId)
      .then(({ text, seq }) => {
        if (text) term.write(text)
        for (const chunk of pending) {
          if (chunk.seq > seq) term.write(chunk.data)
        }
        pending.length = 0
        ready = true
      })
      .catch((error) => console.error('Could not load terminal output:', error))

    // Typing goes to the process, so Ctrl+C and interactive prompts work.
    // xterm also uses onData to answer queries from the program; on a phone that
    // would be a second answer on top of the PC's, so only real keys count there.
    const write = (data: string): void => window.api.commands.write(commandId, data)
    const input = web ? term.onKey(({ key }) => write(key)) : term.onData(write)

    const observer = new ResizeObserver(applyFit)
    observer.observe(host)
    applyFit()
    // Take the size back if a phone changed it in the meantime.
    if (!web) window.addEventListener('focus', applyFit)

    return () => {
      window.removeEventListener('focus', applyFit)
      detachTouch?.()
      observer.disconnect()
      input.dispose()
      unsubscribe()
      term.dispose()
      termRef.current = null
    }
  }, [commandId, reconnects])

  // Colours come from the same CSS variables as the rest of the UI.
  useEffect(() => {
    if (termRef.current) termRef.current.options.theme = readTerminalTheme()
  }, [resolved])

  // The padding around xterm has to carry the terminal's own background, or it
  // reads as a mismatched frame around the terminal in light mode.
  return (
    <div className="flex h-full w-full flex-col">
      <div
        ref={hostRef}
        className="min-h-0 w-full flex-1 overflow-hidden bg-[var(--term-bg)] px-3 py-2 web:touch-none"
      />
      {isWeb() && (
        <TerminalKeys
          onSend={(data) => {
            termRef.current?.scrollToBottom()
            window.api.commands.write(commandId, data)
          }}
          onCopy={() => {
            if (termRef.current) window.api.copyText(visibleText(termRef.current))
          }}
          onFit={() => {
            const term = termRef.current
            if (term) window.api.commands.resize(commandId, term.cols, term.rows)
          }}
        />
      )}
    </div>
  )
}

/** What's on screen right now, with soft-wrapped lines joined back together. */
function visibleText(term: Terminal): string {
  const buffer = term.buffer.active
  let text = ''
  for (let y = buffer.viewportY; y < buffer.viewportY + term.rows; y++) {
    const line = buffer.getLine(y)
    if (!line) break
    if (text && !line.isWrapped) text += '\n'
    const continues = buffer.getLine(y + 1)?.isWrapped ?? false
    text += line.translateToString(!continues)
  }
  return text.trimEnd()
}
