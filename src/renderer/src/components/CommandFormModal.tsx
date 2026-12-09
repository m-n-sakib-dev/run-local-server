import { useState } from 'react'
import type { Command } from '@shared/types'
import { useAppState } from '../context/AppStateContext'
import { DirectoryField, Modal } from './Modal'

export function CommandFormModal({
  projectId,
  command,
  onClose
}: {
  projectId: string
  /** Undefined means "create new". */
  command?: Command
  onClose: () => void
}): React.JSX.Element {
  const { mutate } = useAppState()
  const [name, setName] = useState(command?.name ?? '')
  const [commandText, setCommandText] = useState(command?.command ?? '')
  const [cwd, setCwd] = useState(command?.cwd ?? '')
  const [autoStart, setAutoStart] = useState(command?.autoStart ?? false)

  const canSave = name.trim().length > 0 && commandText.trim().length > 0

  const save = async (): Promise<void> => {
    if (!canSave) return
    const input = { name, command: commandText, cwd, autoStart }
    await mutate(() =>
      command
        ? window.api.commands.update(command.id, input)
        : window.api.commands.create(projectId, input)
    )
    onClose()
  }

  return (
    <Modal title={command ? 'Edit command' : 'New command'} onClose={onClose}>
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
            placeholder="API server"
            onChange={(event) => setName(event.target.value)}
          />
        </div>

        <div>
          <label className="label">Command</label>
          <textarea
            className="input resize-none font-mono"
            rows={3}
            value={commandText}
            placeholder="npm run dev"
            spellCheck={false}
            onChange={(event) => setCommandText(event.target.value)}
          />
          <p className="mt-1 text-muted">
            Runs in your login shell (zsh/bash), exactly as you would type it.
          </p>
        </div>

        <div>
          <label className="label">Folder (optional)</label>
          <DirectoryField
            value={cwd}
            placeholder="Defaults to the project folder"
            onChange={setCwd}
          />
        </div>

        <label className="flex cursor-pointer items-start gap-2">
          <input
            type="checkbox"
            className="mt-0.5 accent-[var(--accent)]"
            checked={autoStart}
            onChange={(event) => setAutoStart(event.target.checked)}
          />
          <span>
            Start automatically
            <span className="block text-muted">
              Runs whenever Server Manager opens — at login too, if Launch at login is on in
              Settings.
            </span>
          </span>
        </label>

        <div className="flex justify-end gap-2 pt-1">
          <button type="button" className="btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn-primary" disabled={!canSave}>
            {command ? 'Save' : 'Add command'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
