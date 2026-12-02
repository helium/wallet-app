import type { QuoteResponse } from '@helium/blockchain-api'
import { PublicKey } from '@solana/web3.js'
import { forwardQuote } from '../forwardQuote'

const inputMint = PublicKey.unique()
const outputMint = PublicKey.unique()

const quoteFor = (input: PublicKey, output: PublicKey) =>
  ({
    inputMint: input.toBase58(),
    outputMint: output.toBase58(),
  } as QuoteResponse)

describe('forwardQuote', () => {
  it('returns a quote that swaps the input mint into the output mint', () => {
    const quote = quoteFor(inputMint, outputMint)
    expect(forwardQuote({ quote, inputMint, outputMint })).toBe(quote)
  })

  it('returns undefined for a reversed "you receive" quote', () => {
    expect(
      forwardQuote({
        quote: quoteFor(outputMint, inputMint),
        inputMint,
        outputMint,
      }),
    ).toBeUndefined()
  })

  it('returns undefined for a quote from a previous input mint', () => {
    expect(
      forwardQuote({
        quote: quoteFor(PublicKey.unique(), outputMint),
        inputMint,
        outputMint,
      }),
    ).toBeUndefined()
  })

  it('returns undefined for a quote from a previous output mint', () => {
    expect(
      forwardQuote({
        quote: quoteFor(inputMint, PublicKey.unique()),
        inputMint,
        outputMint,
      }),
    ).toBeUndefined()
  })

  it('returns undefined when there is no quote', () => {
    expect(
      forwardQuote({ quote: undefined, inputMint, outputMint }),
    ).toBeUndefined()
  })
})
