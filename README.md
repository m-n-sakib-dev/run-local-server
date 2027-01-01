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
npm run dist:mac    # builds "dist/Server-Manager-<version>-arm64.dmg" (+ .zip for the updater)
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

## Updating

Settings → Updates checks the latest GitHub release (also quietly, 10 s after
launch — the Settings button shows a dot when one is waiting). **Update now**
downloads it, replaces the app and restarts it; projects and commands are kept.

- **macOS:** downloads the `.zip`, and after quitting a small script swaps
  `/Applications/Server Manager.app` and reopens it. Ad-hoc signing rules out
  Squirrel/electron-updater, which demand a Developer ID. The app must live
  somewhere writable (Applications), not run from the DMG.
- **Linux .deb:** downloads the new `.deb` and installs it with `pkexec dpkg -i`
  (a password prompt), then relaunches.
- **AppImage:** downloads the new file beside the old one and swaps it in.

To try the flow against the current release, launch an installed build pretending
to be older:

```bash
SERVER_MANAGER_PRETEND_VERSION=0.0.1 "/Applications/Server Manager.app/Contents/MacOS/Server Manager"
```

## Controlling it from a phone

With [Tailscale](https://tailscale.com) on both the computer and the phone, turn on
**Settings → Phone access**, choose a username and password, and open the address it shows (`http://100.x.y.z:4780`)
in the phone's browser. You get the same projects, commands and live terminals, and
can start, stop, type and edit from there. The app has to be running; the tray is
enough. Each computer has its own address.

- **Anyone with the login can run commands on the computer.** The server listens on the
  Tailscale address only, not on your Wi-Fi/LAN, and is off until you turn it on.
- A phone stays logged in for 180 days. **Change login** in the same place sets a new
  username or password (also if you forgot the old one) and logs out every phone.
- A terminal keeps the size it has on the computer and the phone wraps the output.
  For full-screen programs, **Fit** resizes it to the phone; it goes back when
  the window on the computer is focused again.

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

**Sending the app** (`dist/Server-Manager-<version>-arm64.dmg`, ~128 MB — too big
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
| `src/main/remoteServer.ts` | Phone access: serves the UI and a WebSocket over Tailscale |
| `src/main/remoteAuth.ts` | Phone login: password hash, tokens, lockout after wrong tries |
| `src/renderer/src/remoteApi.ts` | `window.api` for a phone's browser, over that WebSocket |
| `src/renderer/src/components/TerminalView.tsx` | xterm.js instance per command |
| `src/renderer/src/styles/index.css` | **All colour tokens**, light and dark |
| `src/shared/` | Types and channel names shared by all three processes |

Terminal output is kept in memory only, never written to disk. Only the command
definitions persist.
