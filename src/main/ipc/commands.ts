import { ipcMain } from 'electron'
import { IPC } from '@shared/ipcChannels'
import type { AppSnapshot } from '@shared/api'
import type { CommandInput, CommandRuntimeState } from '@shared/types'
import * as ptyManager from '../ptyManager'
import * as store from '../store'

export function registerCommandIpc(): void {
  ipcMain.handle(
    IPC.commandsCreate,
    (_event, projectId: string, input: CommandInput): AppSnapshot => {
      store.createCommand(projectId, input)
      return store.snapshot()
    }
  )

  ipcMain.handle(
    IPC.commandsUpdate,
    (_event, id: string, patch: Partial<CommandInput>): AppSnapshot => {
      store.updateCommand(id, patch)
      return store.snapshot()
    }
  )

  ipcMain.handle(IPC.commandsDelete, async (_event, id: string): Promise<AppSnapshot> => {
    await ptyManager.stop(id)
    ptyManager.forgetCommand(id)
    store.deleteCommand(id)
    return store.snapshot()
  })

  ipcMain.handle(IPC.commandsStart, (_event, id: string): CommandRuntimeState =>
    ptyManager.start(id)
  )

  ipcMain.handle(IPC.commandsStop, (_event, id: string): Promise<CommandRuntimeState> =>
    ptyManager.stop(id)
  )

  ipcMain.handle(IPC.commandsRestart, (_event, id: string): Promise<CommandRuntimeState> =>
    ptyManager.restart(id)
  )

  ipcMain.handle(
    IPC.commandsGetAllRuntimeStatus,
    (): Record<string, CommandRuntimeState> => ptyManager.getAllRuntimeStatus()
  )

  ipcMain.handle(IPC.commandsGetBuffer, (_event, id: string) => ptyManager.getBuffer(id))

  // Fire-and-forget: resize events are frequent and the renderer never awaits them.
  ipcMain.on(IPC.commandsResize, (_event, id: string, cols: number, rows: number) => {
    ptyManager.resize(id, cols, rows)
  })

  ipcMain.on(IPC.commandsWrite, (_event, id: string, data: string) => {
    ptyManager.write(id, data)
  })
}
