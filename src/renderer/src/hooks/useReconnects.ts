import { useEffect, useState } from 'react'

/** Goes up each time a phone gets its connection back. Use it as an effect
 *  dependency to reload whatever was missed. Always 0 in the app window. */
export function useReconnects(): number {
  const [count, setCount] = useState(0)

  useEffect(
    () =>
      window.api.onConnectionChanged((connected) => {
        if (connected) setCount((n) => n + 1)
      }),
    []
  )

  return count
}
