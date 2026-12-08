# Server Manager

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
npm run dist:mac    # builds "dist/Server Manager-<version>-arm64.dmg"
npm run dist:linux  # builds "dist/server-manager-<version>-amd64.deb" + an AppImage (run on Linux)
```

`node-pty` is a native module compiled on install, so each platform must be built
on that platform. macOS needs the Xcode Command Line Tools; Linux (Debian/Ubuntu)
needs `sudo apt install build-essential python3`.

### Building on Linux

```bash
git clone https://github.com/m-n-sakib-dev/run-local-server.git
cd run-local-server
npm ci
npm run dist:linux
sudo apt install ./dist/server-manager-*-amd64.deb   # then launch "Server Manager"
```

Commands run in your login shell (`$SHELL`, bash or zsh). "Launch at login" writes
`~/.config/autostart/server-manager.desktop`. On GNOME the tray icon needs the
AppIndicator extension; without it, closing the window hides the app — launch it
again to bring the window back.

## Releasing

Bump `version` in `package.json`, then push a tag:

```bash
git tag v0.1.0 && git push origin v0.1.0
```

`.github/workflows/release.yml` builds the DMG on a macOS runner and the .deb /
AppImage on an Ubuntu runner, then attaches all of them to a GitHub release.

## Sharing it with someone else

The build is **ad-hoc signed, not notarised** — there's no Apple Developer ID
behind it. It runs fine, but macOS treats it as coming from an unidentified
developer, so the recipient has to approve it once.

**Sending the app** (`dist/Server Manager-<version>-arm64.dmg`, ~128 MB — too big
for most chat apps, so use Drive/WeTransfer/a GitHub release):

1. Open the DMG, drag **Server Manager** to Applications.
2. First launch is blocked. Open **System Settings → Privacy & Security**, scroll
   to the message about Server Manager, click **Open Anyway**, then launch again
   and confirm. (On macOS 15+ the old right-click → Open shortcut no longer
   works for unsigned apps.)
3. If it's still refused, `xattr -dr com.apple.quarantine "/Applications/Server Manager.app"`
   clears the download flag.

**Requirements for the recipient:** an Apple Silicon Mac. The build is arm64-only
— an Intel Mac needs a universal build (`electron-builder --mac --universal`).
Nothing else is needed: Node, Xcode tools and node-pty are all bundled.

**Or let them build it** — for another developer this is the cleanest route, with
no Gatekeeper friction at all: clone the repo, `npm install`, `npm run dev`.

Each person's projects live in their own `~/Library/Application Support/Server Manager/data.json`;
nothing is shared or synced between machines.

To ship it without any warnings you'd need the Apple Developer Program ($99/yr)
to sign with a Developer ID and notarise the build.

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
