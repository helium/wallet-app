import { toBN } from '@helium/spl-utils'
import { PublicKey } from '@solana/web3.js'
import BN from 'bn.js'

type MintAccount = { address: PublicKey; decimals: number }

// The input balance to quote, or undefined while the mint accounts still
// describe a previous pair or there is no positive amount to quote.
export const quoteBalance = ({
  inputMint,
  outputMint,
  inputMintAcc,
  outputMintAcc,
  inputAmount,
}: {
  inputMint: PublicKey
  outputMint: PublicKey
  inputMintAcc?: MintAccount
  outputMintAcc?: MintAccount
  inputAmount?: number
}): BN | undefined => {
  if (
    !inputMintAcc?.address?.equals(inputMint) ||
    !outputMintAcc?.address?.equals(outputMint) ||
    typeof inputAmount === 'undefined' ||
    inputAmount <= 0
  ) {
    return undefined
  }
  return toBN(inputAmount, inputMintAcc.decimals)
}
