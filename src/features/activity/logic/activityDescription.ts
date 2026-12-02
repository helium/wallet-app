import { ConfirmedSignatureInfo } from '@solana/web3.js'
import { TFunction } from 'i18next'
import { EnrichedTransaction } from '../../../types/solana'
import { describeActivity } from './describeActivity'
import { displayDescription } from './displayDescription'

// The description a row shows. Enhanced (devnet) rows keep the description
// Enhanced wrote. A signature-only row has none.
export const activityDescriptionOf = ({
  transaction,
  wallet,
  isDevnet,
  nameOf,
  t,
}: {
  transaction: EnrichedTransaction | ConfirmedSignatureInfo
  wallet?: string
  isDevnet: boolean
  nameOf: (address: string) => string | undefined
  t: TFunction
}) => {
  if (!('tokenTransfers' in transaction)) return ''
  if (isDevnet || !wallet) {
    return displayDescription(transaction.description ?? '')
  }
  return displayDescription(describeActivity(transaction, wallet, t, nameOf))
}
