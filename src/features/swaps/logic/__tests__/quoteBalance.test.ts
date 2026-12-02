import { PublicKey } from '@solana/web3.js'
import { quoteBalance } from '../quoteBalance'

const inputMint = PublicKey.unique()
const outputMint = PublicKey.unique()
const otherMint = PublicKey.unique()

const pair = {
  inputMint,
  outputMint,
  inputMintAcc: { address: inputMint, decimals: 6 },
  outputMintAcc: { address: outputMint, decimals: 8 },
}

describe('quoteBalance', () => {
  it('returns the input amount in base units when the accounts match', () => {
    expect(quoteBalance({ ...pair, inputAmount: 1.5 })?.toString()).toBe(
      '1500000',
    )
  })

  it('returns undefined while the input account is for another mint', () => {
    expect(
      quoteBalance({
        ...pair,
        inputMintAcc: { address: otherMint, decimals: 6 },
        inputAmount: 1.5,
      }),
    ).toBeUndefined()
  })

  it('returns undefined while the output account is for another mint', () => {
    expect(
      quoteBalance({
        ...pair,
        outputMintAcc: { address: otherMint, decimals: 8 },
        inputAmount: 1.5,
      }),
    ).toBeUndefined()
  })

  it('returns undefined for a zero amount', () => {
    expect(quoteBalance({ ...pair, inputAmount: 0 })).toBeUndefined()
  })

  it('returns undefined for an undefined amount', () => {
    expect(quoteBalance({ ...pair, inputAmount: undefined })).toBeUndefined()
  })

  it('returns undefined while the accounts are missing', () => {
    expect(
      quoteBalance({ inputMint, outputMint, inputAmount: 1.5 }),
    ).toBeUndefined()
  })
})
