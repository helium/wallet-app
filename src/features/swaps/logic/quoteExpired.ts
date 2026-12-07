// blockchain-api refuses swap.getInstructions when the rebuilt route pays out
// less than the quote promised. It sends QUOTE_EXPIRED. Servers before
// blockchain-api 0.22.0 send BAD_REQUEST with a "Quote expired" message.
export const isQuoteExpiredError = (error: unknown): boolean => {
  if (!(error instanceof Error)) return false
  const { code } = error as { code?: unknown }
  return code === 'QUOTE_EXPIRED' || error.message.startsWith('Quote expired')
}

// blockchain-api refuses swap.getInstructions with TRANSACTION_TOO_LARGE when
// no route for the swap fits one transaction. A new quote does not help.
const isTransactionTooLargeError = (error: unknown): boolean =>
  error instanceof Error &&
  (error as { code?: unknown }).code === 'TRANSACTION_TOO_LARGE'

// Shows a failed swap. On an expired quote it re-quotes the on-screen amount
// and asks the user to review the new price. requote returns undefined when
// there is no amount to quote. A failed re-quote shows through the quote
// error, so this does not show it again. A swap that is too large for one
// transaction shows transactionTooLargeMessage in place of the server text.
export const handleSwapError = async ({
  error,
  requote,
  setError,
  quoteExpiredMessage,
  transactionTooLargeMessage,
}: {
  error: unknown
  requote: () => Promise<unknown> | undefined
  setError: (message: string) => void
  quoteExpiredMessage: string
  transactionTooLargeMessage: string
}) => {
  if (isTransactionTooLargeError(error)) {
    setError(transactionTooLargeMessage)
    return
  }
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
