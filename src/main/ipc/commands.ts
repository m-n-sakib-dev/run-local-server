import { IPC } from '@shared/ipcChannels'
import type { AppSnapshot } from '@shared/api'
import type { CommandInput, CommandRuntimeState } from '@shared/types'
import * as ptyManager from '../ptyManager'
import * as store from '../store'
import { handle, on } from './router'

export function registerCommandIpc(): void {
  handle(
    IPC.commandsCreate,
    (projectId: string, input: CommandInput): AppSnapshot => {
      store.createCommand(projectId, input)
      return store.snapshot()
    }
  )

  handle(
    IPC.commandsUpdate,
    (id: string, patch: Partial<CommandInput>): AppSnapshot => {
      store.updateCommand(id, patch)
      return store.snapshot()
    }
  )

  handle(IPC.commandsDelete, async (id: string): Promise<AppSnapshot> => {
    await ptyManager.stop(id)
    ptyManager.forgetCommand(id)
    store.deleteCommand(id)
    return store.snapshot()
  })

  handle(IPC.commandsStart, (id: string): CommandRuntimeState =>
    ptyManager.start(id)
  )

  handle(IPC.commandsStop, (id: string): Promise<CommandRuntimeState> =>
    ptyManager.stop(id)
  )

  handle(IPC.commandsRestart, (id: string): Promise<CommandRuntimeState> =>
    ptyManager.restart(id)
  )

  handle(
    IPC.commandsGetAllRuntimeStatus,
    (): Record<string, CommandRuntimeState> => ptyManager.getAllRuntimeStatus()
  )

  handle(IPC.commandsGetBuffer, (id: string) => ptyManager.getBuffer(id))

  // Fire-and-forget: resize events are frequent and the renderer never awaits them.
  on(IPC.commandsResize, (id: string, cols: number, rows: number) => {
    ptyManager.resize(id, cols, rows)
  })

  on(IPC.commandsWrite, (id: string, data: string) => {
    ptyManager.write(id, data)
  })
}
