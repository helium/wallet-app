import { handleSwapError } from '../../swaps/logic/quoteExpired'

// On QUOTE_EXPIRED the modal gets a new estimate and does not swap again. The
// swap button stays hidden while the swap is in process, so the new estimate
// shows before the user can swap again.
export const handleSwapAllError = async ({
  error,
  refreshEstimate,
  setError,
  setProcessing,
  quoteExpiredMessage,
}: {
  error: unknown
  refreshEstimate: () => Promise<unknown>
  setError: (message: string) => void
  setProcessing: (processing: boolean) => void
  quoteExpiredMessage: string
}) => {
  await handleSwapError({
    error,
    requote: refreshEstimate,
    setError,
    quoteExpiredMessage,
  })
  setProcessing(false)
}
