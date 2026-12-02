import type { QuoteResponse } from '@helium/blockchain-api'
import { PublicKey } from '@solana/web3.js'

// The quote to build the swap from, or undefined when it does not swap the
// screen's input mint into its output mint. A "you receive" entry quotes the
// pair reversed, and building from that quote would sell the output token.
export const forwardQuote = ({
  quote,
  inputMint,
  outputMint,
}: {
  quote?: QuoteResponse
  inputMint: PublicKey
  outputMint: PublicKey
}): QuoteResponse | undefined => {
  if (
    quote?.inputMint !== inputMint.toBase58() ||
    quote?.outputMint !== outputMint.toBase58()
  ) {
    return undefined
  }
  return quote
}
