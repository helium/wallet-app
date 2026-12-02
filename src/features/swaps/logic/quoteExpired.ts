// blockchain-api refuses swap.getInstructions when the rebuilt route pays out
// less than the quote promised. Newer servers send the QUOTE_EXPIRED code.
// Older servers send only the message, so the prefix stays as a fallback.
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
