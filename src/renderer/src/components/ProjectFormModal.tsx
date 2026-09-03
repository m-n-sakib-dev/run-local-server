import { useState } from 'react'
import type { Project } from '@shared/types'
import { useAppState } from '../context/AppStateContext'
import { DirectoryField, Modal } from './Modal'

export function ProjectFormModal({
  project,
  onClose
}: {
  /** Undefined means "create new". */
  project?: Project
  onClose: () => void
}): React.JSX.Element {
  const { mutate } = useAppState()
  const [name, setName] = useState(project?.name ?? '')
  const [cwd, setCwd] = useState(project?.cwd ?? '')

  const canSave = name.trim().length > 0

  const save = async (): Promise<void> => {
    if (!canSave) return
    const input = { name, cwd }
    await mutate(() =>
      project ? window.api.projects.update(project.id, input) : window.api.projects.create(input)
    )
    onClose()
  }

  return (
    <Modal title={project ? 'Edit project' : 'New project'} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault()
          void save()
        }}
      >
        <div>
          <label className="label">Name</label>
          <input
            className="input"
            value={name}
            autoFocus
            placeholder="Backend API"
            onChange={(event) => setName(event.target.value)}
          />
        </div>

        <div>
          <label className="label">Default folder</label>
          <DirectoryField value={cwd} placeholder="~/code/backend-api" onChange={setCwd} />
          <p className="mt-1 text-muted">Commands run here unless they set their own folder.</p>
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <button type="button" className="btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn-primary" disabled={!canSave}>
            {project ? 'Save' : 'Create project'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
