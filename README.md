# run-local-server

A macOS desktop app for starting your local dev servers. Save the commands you
normally type in a terminal once, then start, stop and restart them from one
window with live terminal output — instead of opening six terminal tabs every
morning.

Built for a single developer's daily workflow: a project per codebase, a named
command per process (API server, worker, migration watcher…), each with its own
start/stop/restart button and its own terminal.

## Features

- **Projects → commands.** Group commands under a project; each command keeps its
  own name, shell command and working directory (inheriting the project's by default).
- **Real terminals.** Every command runs in a PTY through your login shell, so
  colours, progress bars and PATH (nvm, Homebrew, volta) all behave exactly as in
  Terminal.app. You can type into them too — `Ctrl+C`, interactive prompts, Vite's
  `r` to restart.
- **Honest status.** Running / stopped / exited is reported by the process itself,
  so a server that dies on its own shows up as exited, not stuck on running.
- **Start all.** One click runs every command in a project.
- **Auto-start.** Flag the commands you always run, and they start with the app.
- **Launch at login.** Optional; the app then starts quietly into the menu bar
  instead of opening a window.
- **Lives in the menu bar.** Closing the window keeps your servers running.
  Quitting from the tray stops everything cleanly — no orphaned processes.
- **Light / dark / system theme.** Every colour, including the terminals, comes
  from one file: `src/renderer/src/styles/index.css`.

## Development

```bash
npm install     # also rebuilds node-pty against Electron's ABI
npm run dev     # hot-reloading dev build
npm run typecheck
npm run dist    # builds dist/run-local-server-<version>-arm64.dmg
```

Requires Xcode Command Line Tools — `node-pty` is a native module and is compiled
on install.

The packaged app is not code-signed (it's a personal tool), so the first launch
needs **right-click → Open** to get past Gatekeeper. macOS remembers after that.

## Where things live

| Path | Purpose |
|---|---|
| `src/main/ptyManager.ts` | Spawn / stop / restart / crash detection — the core |
| `src/main/store.ts` | Project + command definitions, JSON in `userData` |
| `src/main/ipc/` | IPC handlers, one file per area |
| `src/preload/index.ts` | The typed `window.api` bridge |
| `src/renderer/src/components/TerminalView.tsx` | xterm.js instance per command |
| `src/renderer/src/styles/index.css` | **All colour tokens**, light and dark |
| `src/shared/` | Types and channel names shared by all three processes |

Terminal output is kept in memory only, never written to disk. Only the command
definitions persist.
