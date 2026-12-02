import type { QuoteResponse, TransactionData } from '@helium/blockchain-api'
import { useCurrentWallet } from '@hooks/useCurrentWallet'
import { VersionedTransaction } from '@solana/web3.js'
import { useMutation } from '@tanstack/react-query'
import React, { createContext, useCallback, useContext, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { useBlockchainApi } from './BlockchainApiProvider'

type QuoteGetRequest = {
  inputMint: string
  outputMint: string
  // Base units of the input mint, or of the output mint for ExactOut.
  amount: number
  slippageBps?: number
  platformFeeBps?: number
  swapMode?: 'ExactIn' | 'ExactOut'
}

interface IJupiterContextState {
  loading: boolean
  error: unknown

  getRoute: (opts: QuoteGetRequest) => Promise<QuoteResponse | undefined>
  getSwapTx: (quote: QuoteResponse) => Promise<VersionedTransaction | undefined>
  getSwapTransactionData: (quote: QuoteResponse) => Promise<TransactionData>
}

const JupiterContext = createContext<IJupiterContextState | null>(null)

export const JupiterProvider: React.FC<React.PropsWithChildren> = ({
  children,
}) => {
  const { t } = useTranslation()
  const wallet = useCurrentWallet()
  const client = useBlockchainApi()

  // Quote mutation using oRPC client
  const {
    mutateAsync: fetchQuote,
    isPending,
    error,
  } = useMutation({
    mutationFn: async (opts: QuoteGetRequest) => {
      return client.swap.getQuote({
        inputMint: opts.inputMint,
        outputMint: opts.outputMint,
        amount: String(opts.amount),
        slippageBps: opts.slippageBps ?? 50,
        swapMode: opts.swapMode ?? 'ExactIn',
      })
    },
  })

  // Get swap transaction data using oRPC client. The caller passes the quote:
  // the latest fetched quote can be an exact-output "you receive" price quote.
  const getSwapTransactionData = useCallback(
    async (quote: QuoteResponse): Promise<TransactionData> => {
      if (!wallet) throw new Error(t('errors.account'))

      return client.swap.getInstructions({
        quoteResponse: quote,
        userPublicKey: wallet.toBase58(),
      })
    },
    [wallet, client, t],
  )

  // Get swap transaction (returns first VersionedTransaction for backwards compatibility)
  const getSwapTx = useCallback(
    async (quote: QuoteResponse): Promise<VersionedTransaction | undefined> => {
      const txnData = await getSwapTransactionData(quote)

      if (!txnData.transactions.length) throw new Error(t('errors.swap.tx'))

      return VersionedTransaction.deserialize(
        Buffer.from(txnData.transactions[0].serializedTransaction, 'base64'),
      )
    },
    [getSwapTransactionData, t],
  )

  const getRoute = useCallback(
    async (opts: QuoteGetRequest): Promise<QuoteResponse | undefined> => {
      return fetchQuote(opts)
    },
    [fetchQuote],
  )

  const value = useMemo(
    () => ({
      loading: isPending,
      error,
      getRoute,
      getSwapTx,
      getSwapTransactionData,
    }),
    [isPending, error, getRoute, getSwapTx, getSwapTransactionData],
  )

  return (
    <JupiterContext.Provider value={value}>{children}</JupiterContext.Provider>
  )
}

export const useJupiter = () => {
  const context = useContext(JupiterContext)

  if (!context) {
    throw new Error('useJupiter must be used within a JupiterProvider')
  }

  return context
}
