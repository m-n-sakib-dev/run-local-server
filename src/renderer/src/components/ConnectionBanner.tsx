import { useEffect, useState } from 'react'

/** Phone only: says so when the PC can't be reached. */
export function ConnectionBanner(): React.JSX.Element | null {
  const [connected, setConnected] = useState(true)
  useEffect(() => window.api.onConnectionChanged(setConnected), [])

  if (connected) return null
  return (
    <div className="fixed inset-x-0 bottom-0 z-50 flex items-center justify-center gap-2 border-t border-border bg-raised px-4 py-3">
      <span className="h-2 w-2 animate-pulse rounded-full bg-warning" />
      Reconnecting to your PC…
    </div>
  )
}
