import { IPC } from '@shared/ipcChannels'
import type { AppSnapshot } from '@shared/api'
import type { ProjectInput } from '@shared/types'
import * as ptyManager from '../ptyManager'
import * as store from '../store'
import { handle } from './router'

export function registerProjectIpc(): void {
  handle(IPC.stateLoad, (): AppSnapshot => store.snapshot())

  handle(IPC.projectsCreate, (input: ProjectInput): AppSnapshot => {
    store.createProject(input)
    return store.snapshot()
  })

  handle(
    IPC.projectsUpdate,
    (id: string, patch: Partial<ProjectInput>): AppSnapshot => {
      store.updateProject(id, patch)
      return store.snapshot()
    }
  )

  handle(IPC.projectsDelete, async (id: string): Promise<AppSnapshot> => {
    // Never orphan a dev server just because its project row disappeared.
    for (const command of store.getCommandsForProject(id)) {
      await ptyManager.stop(command.id)
      ptyManager.forgetCommand(command.id)
    }
    store.deleteProject(id)
    return store.snapshot()
  })
}
