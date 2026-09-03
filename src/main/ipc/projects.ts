import { ipcMain } from 'electron'
import { IPC } from '@shared/ipcChannels'
import type { AppSnapshot } from '@shared/api'
import type { ProjectInput } from '@shared/types'
import * as ptyManager from '../ptyManager'
import * as store from '../store'

export function registerProjectIpc(): void {
  ipcMain.handle(IPC.stateLoad, (): AppSnapshot => store.snapshot())

  ipcMain.handle(IPC.projectsCreate, (_event, input: ProjectInput): AppSnapshot => {
    store.createProject(input)
    return store.snapshot()
  })

  ipcMain.handle(
    IPC.projectsUpdate,
    (_event, id: string, patch: Partial<ProjectInput>): AppSnapshot => {
      store.updateProject(id, patch)
      return store.snapshot()
    }
  )

  ipcMain.handle(IPC.projectsDelete, async (_event, id: string): Promise<AppSnapshot> => {
    // Never orphan a dev server just because its project row disappeared.
    for (const command of store.getCommandsForProject(id)) {
      await ptyManager.stop(command.id)
      ptyManager.forgetCommand(command.id)
    }
    store.deleteProject(id)
    return store.snapshot()
  })
}
