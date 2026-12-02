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

// The quote request that estimates the input for a "you receive" entry: sell
// `outputAmount` base units of the output mint for the input mint, and read
// the input from its `outAmount`. The answer is a reversed quote, which
// `forwardQuote` never returns for the swap.
export const inputEstimateRequest = ({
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
  inputMint: outputMint.toBase58(),
  outputMint: inputMint.toBase58(),
  amount: outputAmount.toNumber(),
  slippageBps,
})

// The input, in base units, that a reversed estimate quote answers, or
// undefined when it answers nothing to sell.
export const estimatedInput = (estimate: QuoteResponse): BN | undefined => {
  const input = new BN(estimate.outAmount)
  return input.gtn(0) ? input : undefined
}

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
    route.quote.inAmount !== route.amount ||
    route.quote.swapMode === 'ExactOut' ||
    route.quote.inputMint !== inputMint.toBase58() ||
    route.quote.outputMint !== outputMint.toBase58()
  ) {
    return undefined
  }
  return route.quote
}
