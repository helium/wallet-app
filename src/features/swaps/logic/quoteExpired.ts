// blockchain-api refuses swap.getInstructions when the rebuilt route pays out
// less than the quote promised. Today it sends BAD_REQUEST with a "Quote expired"
// message. The QUOTE_EXPIRED code check is for a planned server change.
export const isQuoteExpiredError = (error: unknown): boolean => {
  if (!(error instanceof Error)) return false
  const { code } = error as { code?: unknown }
  return code === 'QUOTE_EXPIRED' || error.message.startsWith('Quote expired')
}

// Shows a failed swap. On an expired quote it re-quotes the on-screen amount
// and asks the user to review the new price. requote returns undefined when
// there is no amount to quote. A failed re-quote shows through the quote
// error, so this does not show it again.
export const handleSwapError = async ({
  error,
  requote,
  setError,
  quoteExpiredMessage,
}: {
  error: unknown
  requote: () => Promise<unknown> | undefined
  setError: (message: string) => void
  quoteExpiredMessage: string
}) => {
  if (!isQuoteExpiredError(error)) {
    setError((error as Error).message)
    return
  }
  const pending = requote()
  if (!pending) return
  setError(quoteExpiredMessage)
  await pending.catch(() => undefined)
}

// A swap tap found no quote that matches the screen, such as in the frame
// before a new quote request starts. It re-quotes the on-screen amount. With
// no amount to quote it shows noQuoteMessage. A failed re-quote shows through
// the quote error, so this does not show it again.
export const handleMissingQuote = async ({
  requote,
  setError,
  noQuoteMessage,
}: {
  requote: () => Promise<unknown> | undefined
  setError: (message: string) => void
  noQuoteMessage: string
}) => {
  const pending = requote()
  if (!pending) {
    setError(noQuoteMessage)
    return
  }
  await pending.catch(() => undefined)
}
