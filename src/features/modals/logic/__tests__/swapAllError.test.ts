import { handleSwapAllError } from '../swapAllError'

// The oRPC client throws ORPCError, which extends Error and carries the
// server's code. @orpc/client is ESM-only, so Jest cannot load it here.
const expiredError = () =>
  Object.assign(
    new Error(
      "Quote expired: the current route's minimum output is below the quote's; refresh the quote",
    ),
    { code: 'QUOTE_EXPIRED' },
  )

describe('handleSwapAllError', () => {
  const quoteExpiredMessage = 'Price changed'

  it('gets a new estimate once and shows the price-changed message on QUOTE_EXPIRED', async () => {
    const refreshEstimate = jest.fn(() => Promise.resolve())
    const setError = jest.fn()

    await handleSwapAllError({
      error: expiredError(),
      refreshEstimate,
      setError,
      setProcessing: jest.fn(),
      quoteExpiredMessage,
    })

    expect(refreshEstimate).toHaveBeenCalledTimes(1)
    expect(setError).toHaveBeenCalledTimes(1)
    expect(setError).toHaveBeenCalledWith(quoteExpiredMessage)
  })

  it('keeps the swap in process until the new estimate loads', async () => {
    let loadEstimate: () => void = () => undefined
    const refreshEstimate = jest.fn(
      () =>
        new Promise<void>((resolve) => {
          loadEstimate = resolve
        }),
    )
    const setProcessing = jest.fn()
    const handled = handleSwapAllError({
      error: expiredError(),
      refreshEstimate,
      setError: jest.fn(),
      setProcessing,
      quoteExpiredMessage,
    })

    await Promise.resolve()
    expect(setProcessing).not.toHaveBeenCalled()

    loadEstimate()
    await handled
    expect(setProcessing).toHaveBeenCalledTimes(1)
    expect(setProcessing).toHaveBeenCalledWith(false)
  })

  it('shows the message of another error, gets no new estimate and ends the process', async () => {
    const refreshEstimate = jest.fn(() => Promise.resolve())
    const setError = jest.fn()
    const setProcessing = jest.fn()

    await handleSwapAllError({
      error: new Error('Failed to swap IOT: Transaction failed'),
      refreshEstimate,
      setError,
      setProcessing,
      quoteExpiredMessage,
    })

    expect(refreshEstimate).not.toHaveBeenCalled()
    expect(setError).toHaveBeenCalledWith(
      'Failed to swap IOT: Transaction failed',
    )
    expect(setProcessing).toHaveBeenCalledWith(false)
  })
})
