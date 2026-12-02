import type { QuoteResponse } from '@helium/blockchain-api'
import { PublicKey } from '@solana/web3.js'
import BN from 'bn.js'

// A quote and the base-unit input amount it was requested for.
export type ForwardRoute = { quote: QuoteResponse; amount: string }

// The stored form of a forward quote requested for `balance` base units.
export const toForwardRoute = (
  quote: QuoteResponse | undefined,
  balance: BN,
): ForwardRoute | undefined =>
  quote ? { quote, amount: balance.toString() } : undefined

// The quote request that prices a "you receive" entry: the input needed to
// buy exactly `outputAmount` base units of the output mint.
export const inputPriceRequest = ({
  inputMint,
  outputMint,
  outputAmount,
  slippageBps,
}: {
  inputMint: PublicKey
  outputMint: PublicKey
  outputAmount: BN
  slippageBps: number
}) => ({
  inputMint: inputMint.toBase58(),
  outputMint: outputMint.toBase58(),
  amount: outputAmount.toNumber(),
  slippageBps,
  swapMode: 'ExactOut' as const,
})

// The quote to build the swap from, or undefined when it does not sell the
// on-screen input amount of the input mint for the output mint. The swap must
// not sell a reversed pair, an exact-output amount, or a previous amount.
export const forwardQuote = ({
  route,
  inputMint,
  outputMint,
  inputAmount,
}: {
  route?: ForwardRoute
  inputMint: PublicKey
  outputMint: PublicKey
  inputAmount?: BN
}): QuoteResponse | undefined => {
  if (
    !route ||
    !inputAmount ||
    route.amount !== inputAmount.toString() ||
    route.quote.swapMode === 'ExactOut' ||
    route.quote.inputMint !== inputMint.toBase58() ||
    route.quote.outputMint !== outputMint.toBase58()
  ) {
    return undefined
  }
  return route.quote
}
