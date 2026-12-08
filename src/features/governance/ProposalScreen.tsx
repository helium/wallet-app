import BrowseProxies from '@assets/images/browseProxies.svg'
import { ReAnimatedBox } from '@components/AnimatedBox'
import BackScreen from '@components/BackScreen'
import Box from '@components/Box'
import ButtonPressable from '@components/ButtonPressable'
import { DelayedFadeIn } from '@components/FadeInOut'
import { Markdown } from '@components/Markdown'
import SafeAreaBox from '@components/SafeAreaBox'
import Text from '@components/Text'
import TouchableOpacityBox from '@components/TouchableOpacityBox'
import {
  useAnchorAccount,
  useMint,
  useSolanaUnixNow,
} from '@helium/helium-react-hooks'
import { VoterStakeRegistry } from '@helium/idls/lib/types/voter_stake_registry'
import {
  useProposal,
  useProposalConfig,
  useResolutionSettings,
} from '@helium/modular-governance-hooks'
import { useRegistrar, useVote } from '@helium/voter-stake-registry-hooks'
import { proxyVoteMarkerKey } from '@helium/voter-stake-registry-sdk'
import { useCurrentWallet } from '@hooks/useCurrentWallet'
import {
  useVoteMutation,
  useRelinquishVoteMutation,
} from '@hooks/useGovernanceMutations'
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native'
import { Connection, PublicKey } from '@solana/web3.js'
import { useAccountStorage } from '@storage/AccountStorageProvider'
import { useGovernance } from '@storage/GovernanceProvider'
import globalStyles from '@theme/globalStyles'
import { getTimeFromNowFmt } from '@utils/dateTools'
import { humanReadable } from '@utils/formatting'
import { getDerivedProposalState } from '@utils/governanceUtils'
import axios from 'axios'
import BN from 'bn.js'
import React, { useCallback, useMemo, useRef, useState } from 'react'
import { useAsync } from 'react-async-hook'
import { useTranslation } from 'react-i18next'
import { ScrollView } from 'react-native'
import { Edge } from 'react-native-safe-area-context'
import Toast from 'react-native-simple-toast'
import { useSolana } from '../../solana/SolanaProvider'
import { VoteOption } from './VoteOption'
import { proposalOrigin } from './logic/proposalNamespace'
import {
  UnixSeconds,
  canRelinquishChoice,
  canVoteChoice,
  laterUnixNow,
  positionsToRelinquish,
  positionsToVote,
  readSolanaUnixNow,
  relinquishRemovesEveryChoice,
  unixSeconds,
} from './logic/votePositions'
import {
  GovernanceNavigationProp,
  GovernanceStackParamList,
  ProposalV0,
  VoteChoiceWithMeta,
  VotingResultColors,
} from './governanceTypes'

type Route = RouteProp<GovernanceStackParamList, 'ProposalScreen'>
export const ProposalScreen = () => {
  const { t } = useTranslation()
  const route = useRoute<Route>()
  const navigation = useNavigation<GovernanceNavigationProp>()
  const { upsertAccount, currentAccount } = useAccountStorage()
  const [currVote, setCurrVote] = useState(0)
  const [submitLocked, setSubmitLocked] = useState(false)
  // The state reaches a tap only after the next render. The ref stops a second
  // tap before that render.
  const submitLock = useRef(false)
  const [submitUnixNow, setSubmitUnixNow] = useState<UnixSeconds>()
  const safeEdges = useMemo(() => ['bottom'] as Edge[], [])
  const backEdges = useMemo(() => ['top'] as Edge[], [])
  const proposalKey = useMemo(
    () => new PublicKey(route.params.proposal),
    [route.params.proposal],
  )
  const {
    mint,
    loading,
    votingPower,
    positions,
    refetch: refetchState,
  } = useGovernance()
  const {
    submit: castVote,
    isPending: voteMutPending,
    error: voteError,
  } = useVoteMutation()
  const {
    submit: doRelinquish,
    isPending: relinquishMutPending,
    error: relinquishError,
  } = useRelinquishVoteMutation()
  const handleBrowseProxies = useCallback(() => {
    navigation.navigate('ProxiesScreen', {
      mint: mint.toBase58(),
    })
  }, [navigation, mint])
  const { info: proposal } = useProposal(proposalKey)
  const { info: proposalConfig } = useProposalConfig(proposal?.proposalConfig)
  const { info: registrar } = useRegistrar(proposalConfig?.voteController)
  const decimals = useMint(registrar?.votingMints[0].mint)?.info?.decimals
  const { info: resolution } = useResolutionSettings(
    proposalConfig?.stateController,
  )

  const hasSeen = useMemo(() => {
    if (currentAccount?.proposalIdsSeenByMint) {
      return currentAccount.proposalIdsSeenByMint[mint.toBase58()]?.includes(
        proposalKey.toBase58(),
      )
    }
  }, [currentAccount, mint, proposalKey])

  useAsync(async () => {
    if (currentAccount?.address && !hasSeen && proposal && resolution) {
      const { proposalIdsSeenByMint = {} } = currentAccount
      await upsertAccount({
        ...currentAccount,
        proposalIdsSeenByMint: {
          ...proposalIdsSeenByMint,
          [mint.toBase58()]: [
            ...(proposalIdsSeenByMint[mint.toBase58()] || []),
            proposalKey.toBase58(),
          ],
        },
      })
    }
  }, [hasSeen])

  const { didVote, canVote, voters, markers } = useVote(proposalKey)
  const wallet = useCurrentWallet()
  const proxyMarkerKey = useMemo(
    () => wallet && proxyVoteMarkerKey(wallet, proposalKey)[0],
    [wallet, proposalKey],
  )
  const { info: proxyMarker } = useAnchorAccount<
    VoterStakeRegistry,
    'proxyMarkerV0'
  >(proxyMarkerKey, 'proxyMarkerV0')
  const unixNow = useSolanaUnixNow(60 * 5 * 1000)
  const { connection } = useSolana()

  const { error: markdownErr, result: markdown } = useAsync(async () => {
    if (proposal && proposal.uri) {
      // Force HTTPS for security - convert any HTTP URLs to HTTPS
      const secureUri = proposal.uri.replace(/^http:\/\//, 'https://')
      const { data } = await axios.get(secureUri)
      return data
    }
  }, [])

  const transactionError = useMemo(() => {
    if (markdownErr) {
      return markdownErr.message || t('gov.errors.markdown')
    }

    if (voteError) {
      return voteError.message || t('gov.errors.castVote')
    }

    if (relinquishError) {
      return relinquishError.message || t('gov.errors.relinquishVote')
    }

    return undefined
  }, [t, voteError, relinquishError, markdownErr])

  const showError = useMemo(() => {
    if (transactionError) return transactionError
  }, [transactionError])

  const votingResults = useMemo(() => {
    const totalVotes: BN = [...(proposal?.choices || [])].reduce(
      (acc, { weight }) => weight.add(acc) as BN,
      new BN(0),
    )

    const results = proposal?.choices.map((r, index) => ({
      ...r,
      index,
      percent: totalVotes?.isZero()
        ? 100 / proposal?.choices.length
        : // Calculate with 4 decimals of precision
          r.weight.mul(new BN(10000)).div(totalVotes).toNumber() *
          (100 / 10000),
    }))

    return { results, totalVotes }
  }, [proposal])

  const derivedState = useMemo(
    () => getDerivedProposalState(proposal as ProposalV0),
    [proposal],
  )

  const votePositions = useMemo(
    () =>
      positionsToVote({
        positions: positions || [],
        unixNow: unixNow === undefined ? undefined : unixSeconds(unixNow),
      }),
    [positions, unixNow],
  )
  const relinquishPositions = useMemo(
    () =>
      positionsToRelinquish({
        positions: positions || [],
        unixNow: laterUnixNow(
          unixNow === undefined ? undefined : unixSeconds(unixNow),
          submitUnixNow,
        ),
      }),
    [positions, unixNow, submitUnixNow],
  )
  const voteMarkers = useMemo(
    () => (markers || []).flatMap((marker) => marker.info || []),
    [markers],
  )
  const canVoteSent = (choice: number) =>
    (canVote(choice) ?? false) &&
    canVoteChoice({
      choice,
      sent: votePositions,
      markers: voteMarkers,
      proxyMarkerChoices: proxyMarker?.choices || [],
      maxChoicesPerVoter: proposal?.maxChoicesPerVoter || 0,
    })
  const canRelinquish = (choice: number) =>
    canRelinquishChoice({
      choice,
      sent: relinquishPositions,
      markers: voteMarkers,
      proxyMarkerChoices: proxyMarker?.choices || [],
    })

  const handleVote = (choice: VoteChoiceWithMeta) => async () => {
    if (submitLock.current || !canVoteSent(choice.index)) return
    submitLock.current = true
    setCurrVote(choice.index)
    setSubmitLocked(true)
    try {
      await castVote(
        {
          proposalKey: proposalKey.toBase58(),
          positionMints: votePositions.map((p) => p.mint.toBase58()),
          choice: choice.index,
        },
        {
          header: t('gov.transactions.castVote'),
          message: t('gov.proposals.castVoteFor', { choice: choice.name }),
        },
      )
      refetchState()
    } finally {
      submitLock.current = false
      setSubmitLocked(false)
    }
  }

  const handleRelinquish = (choice: VoteChoiceWithMeta) => async () => {
    if (submitLock.current || !canRelinquish(choice.index)) return
    submitLock.current = true
    setCurrVote(choice.index)
    setSubmitLocked(true)
    try {
      // The screen clock can be 5 minutes old. Build the list again from the
      // time on the Solana clock now, read without the account cache.
      const freshUnixNow = await readSolanaUnixNow(
        connection && new Connection(connection.rpcEndpoint),
      )
      if (freshUnixNow !== undefined) setSubmitUnixNow(freshUnixNow)
      const sent = positionsToRelinquish({
        positions: positions || [],
        unixNow: freshUnixNow,
      })
      if (
        canRelinquishChoice({
          choice: choice.index,
          sent,
          markers: voteMarkers,
          proxyMarkerChoices: proxyMarker?.choices || [],
        })
      ) {
        await doRelinquish(
          {
            proposalKey: proposalKey.toBase58(),
            positionMints: sent.map((p) => p.mint.toBase58()),
            choice: choice.index,
          },
          {
            header: t('gov.transactions.relinquishVote'),
            message: t(
              relinquishRemovesEveryChoice({
                origin,
                choice: choice.index,
                sent,
                markers: voteMarkers,
              })
                ? 'gov.proposals.relinquishEveryChoice'
                : 'gov.proposals.relinquishVoteFor',
              { choice: choice.name },
            ),
          },
        )
        refetchState()
      } else {
        // TODO(security-batch): the text for a clock read that failed is a
        // product decision.
        Toast.show(
          t(
            freshUnixNow === undefined
              ? 'gov.proposals.relinquishClockUnknown'
              : 'gov.proposals.relinquishChanged',
          ),
        )
      }
    } finally {
      submitLock.current = false
      setSubmitLocked(false)
    }
  }

  const endTs =
    resolution &&
    (proposal?.state.resolved
      ? proposal?.state.resolved.endTs
      : proposal?.state.voting?.startTs.add(
          resolution.settings.nodes.find(
            (node) => typeof node.offsetFromStartTs !== 'undefined',
          )?.offsetFromStartTs?.offset ?? new BN(0),
        ))

  const completed = endTs && endTs.toNumber() <= Date.now().valueOf() / 1000
  const noVotingPower = !loading && (!votingPower || votingPower.isZero())
  const voted = !voteMutPending && didVote?.some((n) => n)
  const origin = proposalOrigin({ registrar, proposal })
  const showVoteResults =
    derivedState !== 'cancelled' &&
    (voted ||
      derivedState === 'passed' ||
      derivedState === 'failed' ||
      derivedState === 'completed' ||
      completed)

  return (
    <ReAnimatedBox entering={DelayedFadeIn} style={globalStyles.container}>
      <BackScreen
        headerTopMargin="l"
        padding="none"
        title="Proposal Overview"
        edges={backEdges}
      >
        <SafeAreaBox
          edges={safeEdges}
          backgroundColor="transparent"
          flex={1}
          marginTop="l"
        >
          <ScrollView>
            <Box paddingHorizontal="m">
              <Box
                flexGrow={1}
                justifyContent="center"
                backgroundColor="surfaceSecondary"
                borderRadius="l"
                padding="m"
              >
                <Box flexDirection="row">
                  {proposal?.tags
                    .filter((tag) => tag !== 'tags')
                    .map((tag, idx) => (
                      <Box
                        key={tag}
                        marginLeft={idx > 0 ? 's' : 'none'}
                        padding="s"
                        backgroundColor={
                          tag.toLowerCase().includes('temp check')
                            ? 'orange500'
                            : 'black600'
                        }
                        borderRadius="m"
                      >
                        <Text variant="body3" color="secondaryText">
                          {tag.toUpperCase()}
                        </Text>
                      </Box>
                    ))}
                </Box>
                <Box flexShrink={1} marginTop="ms">
                  <Text variant="subtitle3" color="primaryText">
                    {proposal?.name}
                  </Text>
                </Box>
                <Box marginTop="ms">
                  <Box flexDirection="row" justifyContent="space-between">
                    <Box>
                      {derivedState === 'active' && !completed && (
                        <Text variant="body2" color="secondaryText">
                          {t('gov.proposals.estTime')}
                        </Text>
                      )}
                      {derivedState === 'active' && completed && (
                        <Text variant="body2" color="secondaryText">
                          {t('gov.proposals.votingClosed')}
                        </Text>
                      )}
                      {derivedState === 'passed' && (
                        <Text variant="body2" color="greenBright500">
                          {t('gov.proposals.success')}
                        </Text>
                      )}
                      {derivedState === 'completed' && (
                        <Text variant="body2" color="greenBright500">
                          {t('gov.proposals.completed')}
                        </Text>
                      )}
                      {derivedState === 'failed' && (
                        <Text variant="body2" color="error">
                          {t('gov.proposals.failed')}
                        </Text>
                      )}
                      {derivedState === 'cancelled' && (
                        <Text variant="body2" color="orange500">
                          {t('gov.proposals.cancelled')}
                        </Text>
                      )}
                      {derivedState !== 'cancelled' && (
                        <Text variant="body2" color="primaryText">
                          {getTimeFromNowFmt(endTs || new BN(0))}
                        </Text>
                      )}
                    </Box>
                    {derivedState !== 'cancelled' && (
                      <Box>
                        <Text
                          variant="body2"
                          color="secondaryText"
                          textAlign="right"
                        >
                          {t('gov.proposals.votes')}
                        </Text>
                        <Text
                          variant="body2"
                          color="primaryText"
                          textAlign="right"
                        >
                          {humanReadable(votingResults?.totalVotes, decimals) ||
                            'None'}
                        </Text>
                      </Box>
                    )}
                  </Box>
                  {showVoteResults &&
                    votingResults?.totalVotes.gt(new BN(0)) && (
                      <Box
                        backgroundColor="surfaceSecondary"
                        borderRadius="l"
                        paddingTop="m"
                      >
                        {votingResults.results
                          ?.sort((a, b) => b.percent - a.percent)
                          .map((r, idx) => (
                            <Box
                              key={r.name}
                              flex={1}
                              marginTop={idx > 0 ? 's' : 'none'}
                            >
                              <Text
                                variant="body2"
                                color="primaryText"
                                marginBottom="xs"
                              >
                                {r.name}
                              </Text>
                              <Box
                                flexDirection="row"
                                flex={1}
                                backgroundColor="grey900"
                                borderRadius="m"
                                overflow="hidden"
                                marginBottom="xs"
                              >
                                <Box
                                  flexDirection="row"
                                  height={6}
                                  width={`${r.percent}%`}
                                  backgroundColor={VotingResultColors[r.index]}
                                />
                              </Box>
                              <Box
                                flexDirection="row"
                                justifyContent="space-between"
                              >
                                <Text
                                  variant="body2"
                                  color="secondaryText"
                                  marginRight="ms"
                                >
                                  {humanReadable(r.weight, decimals)}
                                </Text>
                                <Text variant="body2" color="primaryText">
                                  {r.percent.toFixed(2)}%
                                </Text>
                              </Box>
                            </Box>
                          ))}
                      </Box>
                    )}
                </Box>
              </Box>
              {noVotingPower && (
                <TouchableOpacityBox
                  onPress={() =>
                    navigation.push('PositionsScreen', {
                      mint: mint.toBase58(),
                    })
                  }
                >
                  <Box
                    flexDirection="row"
                    justifyContent="space-between"
                    alignItems="center"
                    flexGrow={1}
                    backgroundColor="surfaceSecondary"
                    borderRadius="l"
                    padding="m"
                    marginTop="m"
                  >
                    <Text variant="body2" color="flamenco">
                      {`${t('gov.votingPower.noPower')}, ${t(
                        'gov.votingPower.increase',
                      )}`}
                    </Text>
                    <Text variant="subtitle1" color="primaryText">
                      &gt;
                    </Text>
                  </Box>
                </TouchableOpacityBox>
              )}
              {derivedState === 'active' && !noVotingPower && (
                <>
                  <Box
                    flexGrow={1}
                    justifyContent="center"
                    backgroundColor="surfaceSecondary"
                    borderRadius="l"
                    padding="m"
                    marginTop="m"
                  >
                    {origin === 'foreign' ? (
                      <Text variant="body2" color="primaryText">
                        {t('gov.proposals.foreignProposal')}
                      </Text>
                    ) : (
                      <>
                        <Text variant="body2" color="primaryText">
                          {t('gov.proposals.toVote', {
                            maxChoicesPerVoter: proposal?.maxChoicesPerVoter,
                            choicesLength: proposal?.choices.length,
                          })}
                        </Text>
                        <Box flexDirection="row" alignItems="center">
                          <Box
                            borderBottomColor="white"
                            opacity={0.5}
                            borderBottomWidth={1}
                            flex={1}
                          />
                          <Text
                            color="white"
                            opacity={0.5}
                            p="m"
                            variant="body2"
                          >
                            OR
                          </Text>
                          <Box
                            borderBottomColor="white"
                            opacity={0.5}
                            borderBottomWidth={1}
                            flex={1}
                          />
                        </Box>
                        <Text variant="body2" color="primaryText">
                          {t('gov.proposals.assignProxy')}
                        </Text>
                        <ButtonPressable
                          fontSize={16}
                          height={48}
                          backgroundColor="black500"
                          LeadingComponent={
                            <BrowseProxies width={18} height={18} />
                          }
                          borderRadius="round"
                          mt="m"
                          onPress={handleBrowseProxies}
                          padding="s"
                          title={t('gov.assignProxy.browseProxies')}
                        />
                      </>
                    )}
                  </Box>
                  <Box flexGrow={1} justifyContent="center" mt="m" gap="ms">
                    {showError && (
                      <Box
                        flexDirection="row"
                        backgroundColor="surfaceSecondary"
                        borderRadius="l"
                        padding="m"
                      >
                        <Text variant="body3Medium" color="red500">
                          {showError}
                        </Text>
                      </Box>
                    )}
                    <Box flex={1} flexDirection="column" gap="m">
                      {/* On a foreign proposal the owner can only relinquish.
                          blockchain-api relinquishVote builds
                          relinquish_foreign_vote_v0, which removes every choice
                          of the position. */}
                      {votingResults.results
                        ?.filter(
                          (r) => origin !== 'foreign' || didVote?.[r.index],
                        )
                        .map((r) => (
                          <Box
                            backgroundColor="surfaceSecondary"
                            borderRadius="l"
                            padding="xs"
                          >
                            <VoteOption
                              voters={voters?.[r.index] || []}
                              key={r.name}
                              voting={
                                currVote === r.index &&
                                (voteMutPending ||
                                  relinquishMutPending ||
                                  submitLocked)
                              }
                              option={r}
                              didVote={didVote?.[r.index]}
                              canVote={
                                origin === 'own' &&
                                !submitLocked &&
                                canVoteSent(r.index)
                              }
                              canRelinquishVote={
                                !submitLocked && canRelinquish(r.index)
                              }
                              onVote={handleVote(r)}
                              onRelinquishVote={handleRelinquish(r)}
                            />
                          </Box>
                        ))}
                    </Box>
                  </Box>
                </>
              )}
              {markdown && (
                <Box
                  flexGrow={1}
                  justifyContent="center"
                  backgroundColor="surfaceSecondary"
                  borderRadius="l"
                  padding="m"
                  marginTop="m"
                >
                  <Markdown markdown={markdown} />
                </Box>
              )}
            </Box>
          </ScrollView>
        </SafeAreaBox>
      </BackScreen>
    </ReAnimatedBox>
  )
}

export default ProposalScreen
