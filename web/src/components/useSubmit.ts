import { useState, type FormEvent } from 'react'
import { errorText } from '../lib/api'

/**
 * Form submit handling: runs `action` once at a time, keeps the error message of a failed run and
 * clears it on the next one.
 */
export function useSubmit(action: () => Promise<void>) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    action()
      .catch((err: unknown) => setError(errorText(err)))
      .finally(() => setBusy(false))
  }

  return { busy, error, onSubmit }
}
