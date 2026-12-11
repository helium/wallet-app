import Box from '@components/Box'
import { useSubDaoDelegationSplit } from '@helium/voter-stake-registry-hooks'
import { useGovernance } from '@storage/GovernanceProvider'
import BN from 'bn.js'
import React, { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { SplitBar } from '../SplitBar'

export const DataSplitBars = () => {
  const { t } = useTranslation()
  const { voteService } = useGovernance()
  const { data: delegationData, isLoading: delegationLoading } =
    useSubDaoDelegationSplit({
      voteService,
    })
  const { iot: iotDelegation, mobile: mobileDelegation } = delegationData || {}

  const totalVetokens = useMemo(() => {
    if (mobileDelegation && iotDelegation) {
      return new BN(mobileDelegation).add(new BN(iotDelegation))
    }
  }, [mobileDelegation, iotDelegation])

  const mobileDelegationPercentage = useMemo(() => {
    if (mobileDelegation && totalVetokens) {
      return (
        new BN(mobileDelegation)
          .mul(new BN(10000))
          .div(totalVetokens)
          .toNumber() / 100
      )
    }
  }, [mobileDelegation, totalVetokens])

  const iotDelegationPercentage = useMemo(() => {
    if (iotDelegation && totalVetokens) {
      return (
        new BN(iotDelegation).mul(new BN(10000)).div(totalVetokens).toNumber() /
        100
      )
    }
  }, [iotDelegation, totalVetokens])

  if (delegationLoading) return null

  if (!mobileDelegationPercentage || !iotDelegationPercentage) {
    return null
  }

  return (
    <Box marginTop="l" marginBottom="l">
      <SplitBar
        title={t('gov.automation.delegationSplit')}
        leftValue={`${mobileDelegationPercentage?.toFixed(1) || '0.0'}%`}
        rightValue={`${iotDelegationPercentage?.toFixed(1) || '0.0'}%`}
        leftPercentage={mobileDelegationPercentage || 0}
        rightPercentage={iotDelegationPercentage || 0}
        leftColor="mobileBlue"
        rightColor="iotGreen"
        leftLabel="Mobile"
        rightLabel="IOT"
      />
    </Box>
  )
}
