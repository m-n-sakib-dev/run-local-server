import { useEffect, useState } from 'react'
import type { UpdateState } from '@shared/types'

/** Live updater state from the main process (null until the first answer). */
export function useUpdates(): UpdateState | null {
  const [state, setState] = useState<UpdateState | null>(null)

  useEffect(() => {
    void window.api.updates.getState().then(setState)
    return window.api.updates.onStateChanged(setState)
  }, [])

  return state
}
