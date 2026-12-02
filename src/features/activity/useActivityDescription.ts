import { useCurrentWallet } from '@hooks/useCurrentWallet'
import { ConfirmedSignatureInfo } from '@solana/web3.js'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { useSolana } from '../../solana/SolanaProvider'
import { useAccountStorage } from '../../storage/AccountStorageProvider'
import { EnrichedTransaction } from '../../types/solana'
import * as Logger from '../../utils/logger'
import { activityDescriptionOf } from './logic/activityDescription'
import { contactNameOf } from './logic/contactName'

// The row description, built at render so it can name address-book contacts.
export const useActivityDescription = (
  transaction: EnrichedTransaction | ConfirmedSignatureInfo,
) => {
  const { t } = useTranslation()
  const wallet = useCurrentWallet()
  const { isDevnet } = useSolana()
  const { contactsForNetType } = useAccountStorage()

  return useMemo(() => {
    try {
      return activityDescriptionOf({
        transaction,
        wallet: wallet?.toBase58(),
        isDevnet,
        nameOf: contactNameOf(contactsForNetType()),
        t,
      })
    } catch (e) {
      Logger.error(e)
      return ''
    }
  }, [contactsForNetType, isDevnet, t, transaction, wallet])
}
