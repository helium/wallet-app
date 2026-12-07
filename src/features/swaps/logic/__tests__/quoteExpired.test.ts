import {
  handleMissingQuote,
  handleSwapError,
  isQuoteExpiredError,
} from '../quoteExpired'

const expiredError = () =>
  new Error(
    "Quote expired: the current route's minimum output is below the quote's; refresh the quote",
  )

// The oRPC client throws ORPCError, which extends Error and carries the
// server's message. @orpc/client is ESM-only, so Jest cannot load it here.
describe('isQuoteExpiredError', () => {
  it('matches the blockchain-api quote-expired refusal', () => {
    expect(isQuoteExpiredError(expiredError())).toBe(true)
  })

  it('does not match other swap errors', () => {
    expect(isQuoteExpiredError(new Error('No routes found'))).toBe(false)
    expect(isQuoteExpiredError(new Error('Swap tx not generated'))).toBe(false)
    expect(isQuoteExpiredError(new Error('Quote not found'))).toBe(false)
  })

  it('matches the QUOTE_EXPIRED code with any message', () => {
    const error = Object.assign(new Error('Bad request'), {
      code: 'QUOTE_EXPIRED',
    })
    expect(isQuoteExpiredError(error)).toBe(true)
  })

  it('matches the BAD_REQUEST quote-expired message the server sends today', () => {
    const error = Object.assign(expiredError(), { code: 'BAD_REQUEST' })
    expect(isQuoteExpiredError(error)).toBe(true)
  })

  it('does not match another code', () => {
    const error = Object.assign(new Error('Too many requests'), {
      code: 'RATE_LIMITED',
    })
    expect(isQuoteExpiredError(error)).toBe(false)
  })

  it('does not match values that are not errors', () => {
    expect(isQuoteExpiredError('Quote expired')).toBe(false)
    expect(isQuoteExpiredError(undefined)).toBe(false)
  })
})

describe('handleSwapError', () => {
  const quoteExpiredMessage = 'Price changed'
  const transactionTooLargeMessage = 'Swap too large'

  it('re-quotes and shows the price-changed message on a quote-expired error', async () => {
    const requote = jest.fn(() => Promise.resolve())
    const setError = jest.fn()

    await handleSwapError({
      error: expiredError(),
      requote,
      setError,
      quoteExpiredMessage,
      transactionTooLargeMessage,
    })

    expect(requote).toHaveBeenCalledTimes(1)
    expect(setError).toHaveBeenCalledWith(quoteExpiredMessage)
  })

  it('waits for the re-quote and does not throw when it fails', async () => {
    let rejectRequote: (error: Error) => void = () => undefined
    const requote = jest.fn(
      () =>
        new Promise<void>((_resolve, reject) => {
          rejectRequote = reject
        }),
    )
    let settled = false
    const handled = handleSwapError({
      error: expiredError(),
      requote,
      setError: jest.fn(),
      quoteExpiredMessage,
      transactionTooLargeMessage,
    }).then(() => {
      settled = true
    })

    await Promise.resolve()
    expect(settled).toBe(false)

    rejectRequote(new Error('No routes found'))
    await handled
    expect(settled).toBe(true)
  })

  it('shows nothing when there is no amount to re-quote', async () => {
    const setError = jest.fn()

    await handleSwapError({
      error: expiredError(),
      requote: () => undefined,
      setError,
      quoteExpiredMessage,
      transactionTooLargeMessage,
    })

    expect(setError).not.toHaveBeenCalled()
  })

  it('shows the message of any other error and does not re-quote', async () => {
    const requote = jest.fn(() => Promise.resolve())
    const setError = jest.fn()

    await handleSwapError({
      error: new Error('Swap tx not generated'),
      requote,
      setError,
      quoteExpiredMessage,
      transactionTooLargeMessage,
    })

    expect(requote).not.toHaveBeenCalled()
    expect(setError).toHaveBeenCalledWith('Swap tx not generated')
  })

  it('shows the too-large message and does not re-quote when the route does not fit one transaction', async () => {
    const requote = jest.fn(() => Promise.resolve())
    const setError = jest.fn()

    await handleSwapError({
      error: Object.assign(
        new Error(
          'Jupiter found no route for this swap that fits one transaction (1300 bytes, limit 1232)',
        ),
        { code: 'TRANSACTION_TOO_LARGE' },
      ),
      requote,
      setError,
      quoteExpiredMessage,
      transactionTooLargeMessage,
    })

    expect(requote).not.toHaveBeenCalled()
    expect(setError).toHaveBeenCalledTimes(1)
    expect(setError).toHaveBeenCalledWith(transactionTooLargeMessage)
  })
})

describe('handleMissingQuote', () => {
  const noQuoteMessage = 'Swap routes missing'

  it('waits for the re-quote and shows nothing when it succeeds', async () => {
    let resolveRequote: () => void = () => undefined
    const requote = jest.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveRequote = resolve
        }),
    )
    const setError = jest.fn()
    let settled = false
    const handled = handleMissingQuote({
      requote,
      setError,
      noQuoteMessage,
    }).then(() => {
      settled = true
    })

    await Promise.resolve()
    expect(settled).toBe(false)

    resolveRequote()
    await handled
    expect(settled).toBe(true)
    expect(requote).toHaveBeenCalledTimes(1)
    expect(setError).not.toHaveBeenCalled()
  })

  it('waits for the re-quote and does not throw when it fails', async () => {
    let rejectRequote: (error: Error) => void = () => undefined
    const requote = jest.fn(
      () =>
        new Promise<void>((_resolve, reject) => {
          rejectRequote = reject
        }),
    )
    const setError = jest.fn()
    let settled = false
    const handled = handleMissingQuote({
      requote,
      setError,
      noQuoteMessage,
    }).then(() => {
      settled = true
    })

    await Promise.resolve()
    expect(settled).toBe(false)

    rejectRequote(new Error('No routes found'))
    await handled
    expect(settled).toBe(true)
    expect(setError).not.toHaveBeenCalled()
  })

  it('shows the no-quote message when there is no amount to re-quote', async () => {
    const setError = jest.fn()

    await handleMissingQuote({
      requote: () => undefined,
      setError,
      noQuoteMessage,
    })

    expect(setError).toHaveBeenCalledTimes(1)
    expect(setError).toHaveBeenCalledWith(noQuoteMessage)
  })
})
