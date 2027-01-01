import type {
  Command,
  CommandInput,
  CommandRuntimeState,
  Project,
  ProjectInput,
  PtyBuffer,
  ThemeMode,
  TitleBarColors,
  UpdateState
} from './types'

/** Definitions are tiny, so every mutation just hands back the full snapshot. */
export interface AppSnapshot {
  projects: Project[]
  commands: Command[]
}

/** The complete surface the preload bridge exposes to the renderer as `window.api`. */
export interface RendererApi {
  loadState(): Promise<AppSnapshot>

  projects: {
    create(input: ProjectInput): Promise<AppSnapshot>
    update(id: string, patch: Partial<ProjectInput>): Promise<AppSnapshot>
    remove(id: string): Promise<AppSnapshot>
  }

  commands: {
    create(projectId: string, input: CommandInput): Promise<AppSnapshot>
    update(id: string, patch: Partial<CommandInput>): Promise<AppSnapshot>
    remove(id: string): Promise<AppSnapshot>
    start(id: string): Promise<CommandRuntimeState>
    stop(id: string): Promise<CommandRuntimeState>
    restart(id: string): Promise<CommandRuntimeState>
    getAllRuntimeStatus(): Promise<Record<string, CommandRuntimeState>>
    /** Scrollback captured so far, so a terminal mounting late doesn't miss output. */
    getBuffer(id: string): Promise<PtyBuffer>
    resize(id: string, cols: number, rows: number): void
    /** Keystrokes typed into the terminal, so it behaves like a real one. */
    write(id: string, data: string): void
  }

  selectDirectory(): Promise<string | null>
  copyText(text: string): void

  /** The OS this runs on — macOS and Linux draw the title bar differently. */
  platform: NodeJS.Platform
  /** Tells main the theme changed, so native chrome (title bar, dialogs) matches. */
  setTheme(mode: ThemeMode, titleBar: TitleBarColors): void

  settings: {
    getAutoLaunch(): Promise<boolean>
    setAutoLaunch(enabled: boolean): Promise<boolean>
  }

  updates: {
    getState(): Promise<UpdateState>
    /** Asks GitHub for the latest release. Resolves with the resulting state. */
    check(): Promise<UpdateState>
    /** Downloads the available update, swaps it in and relaunches the app. */
    install(): Promise<void>
    onStateChanged(cb: (state: UpdateState) => void): () => void
  }

  /** Subscribes to one command's pty output. Returns an unsubscribe function.
   *  `seq` is the cumulative offset, so a late-mounting terminal can replay the
   *  buffer and then skip chunks it already received. */
  onPtyData(commandId: string, cb: (data: string, seq: number) => void): () => void
  /** Subscribes to status changes for every command. Returns an unsubscribe function. */
  onStatusChanged(cb: (state: CommandRuntimeState) => void): () => void
}
