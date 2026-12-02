import type { QuoteResponse } from '@helium/blockchain-api'
import { PublicKey } from '@solana/web3.js'
import BN from 'bn.js'
import {
  estimatedInput,
  forwardQuote,
  inputEstimateRequest,
  toForwardRoute,
} from '../forwardQuote'

const inputMint = PublicKey.unique()
const outputMint = PublicKey.unique()

const quoteFor = (
  input: PublicKey,
  output: PublicKey,
  swapMode = 'ExactIn',
  inAmount = '1000',
) =>
  ({
    inputMint: input.toBase58(),
    outputMint: output.toBase58(),
    inAmount,
    swapMode,
  } as QuoteResponse)

const routeFor = (quote: QuoteResponse, amount = '1000') => ({
  quote,
  amount,
})

describe('forwardQuote', () => {
  it('returns the quote for the on-screen amount of the input mint', () => {
    const quote = quoteFor(inputMint, outputMint)
    expect(
      forwardQuote({
        route: routeFor(quote),
        inputMint,
        outputMint,
        inputAmount: new BN(1000),
      }),
    ).toBe(quote)
  })

  it('returns undefined for a quote requested for another amount', () => {
    expect(
      forwardQuote({
        route: routeFor(quoteFor(inputMint, outputMint), '999'),
        inputMint,
        outputMint,
        inputAmount: new BN(1000),
      }),
    ).toBeUndefined()
  })

  it('returns undefined for a quote that sells another amount', () => {
    expect(
      forwardQuote({
        route: routeFor(quoteFor(inputMint, outputMint, 'ExactIn', '999')),
        inputMint,
        outputMint,
        inputAmount: new BN(1000),
      }),
    ).toBeUndefined()
  })

  it('returns undefined when there is no on-screen amount', () => {
    expect(
      forwardQuote({
        route: routeFor(quoteFor(inputMint, outputMint)),
        inputMint,
        outputMint,
        inputAmount: undefined,
      }),
    ).toBeUndefined()
  })

  it('returns undefined for an exact-output quote', () => {
    expect(
      forwardQuote({
        route: routeFor(quoteFor(inputMint, outputMint, 'ExactOut')),
        inputMint,
        outputMint,
        inputAmount: new BN(1000),
      }),
    ).toBeUndefined()
  })

  it('returns undefined for a reversed quote', () => {
    expect(
      forwardQuote({
        route: routeFor(quoteFor(outputMint, inputMint)),
        inputMint,
        outputMint,
        inputAmount: new BN(1000),
      }),
    ).toBeUndefined()
  })

  it('returns undefined for a quote from a previous input mint', () => {
    expect(
      forwardQuote({
        route: routeFor(quoteFor(PublicKey.unique(), outputMint)),
        inputMint,
        outputMint,
        inputAmount: new BN(1000),
      }),
    ).toBeUndefined()
  })

  it('returns undefined for a quote from a previous output mint', () => {
    expect(
      forwardQuote({
        route: routeFor(quoteFor(inputMint, PublicKey.unique())),
        inputMint,
        outputMint,
        inputAmount: new BN(1000),
      }),
    ).toBeUndefined()
  })

  it('returns undefined when there is no quote', () => {
    expect(
      forwardQuote({
        route: undefined,
        inputMint,
        outputMint,
        inputAmount: new BN(1000),
      }),
    ).toBeUndefined()
  })
})

describe('toForwardRoute', () => {
  it('keeps the quote with the amount it was requested for', () => {
    const quote = quoteFor(inputMint, outputMint)
    expect(toForwardRoute(quote, new BN(1000))).toEqual({
      quote,
      amount: '1000',
    })
  })

  it('stores nothing when no quote came back', () => {
    expect(toForwardRoute(undefined, new BN(1000))).toBeUndefined()
  })
})

describe('inputEstimateRequest', () => {
  const request = inputEstimateRequest({
    inputMint,
    outputMint,
    outputAmount: new BN(5000),
    slippageBps: 30,
  })

  it('quotes the output amount from the output mint into the input mint', () => {
    expect(request).toEqual({
      inputMint: outputMint.toBase58(),
      outputMint: inputMint.toBase58(),
      amount: 5000,
      slippageBps: 30,
    })
  })

  it('answers with a quote the swap never uses', () => {
    const estimate = {
      inputMint: request.inputMint,
      outputMint: request.outputMint,
      inAmount: '5000',
      outAmount: '1000',
      swapMode: 'ExactIn',
    } as QuoteResponse
    expect(
      forwardQuote({
        route: toForwardRoute(estimate, new BN(1000)),
        inputMint,
        outputMint,
        inputAmount: new BN(1000),
      }),
    ).toBeUndefined()
  })
})

describe('estimatedInput', () => {
  const estimate = (outAmount: string) =>
    ({
      inputMint: outputMint.toBase58(),
      outputMint: inputMint.toBase58(),
      inAmount: '100000000',
      outAmount,
    } as QuoteResponse)

  it('reads the input from the reversed quote output', () => {
    expect(estimatedInput(estimate('2500000'))?.toString()).toBe('2500000')
  })

  it('returns undefined for a zero estimate', () => {
    expect(estimatedInput(estimate('0'))).toBeUndefined()
  })
})
