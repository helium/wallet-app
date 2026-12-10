import { Commitment, PublicKey, SYSVAR_CLOCK_PUBKEY } from '@solana/web3.js'
import BN from 'bn.js'
import { withTimeout } from '../../../utils/oraclePrice'
import { ProposalOrigin } from './proposalNamespace'

// Seconds since the Unix epoch on the Solana clock.
export type UnixSeconds = number & { readonly unit: 'UnixSeconds' }

export const unixSeconds = (seconds: number): UnixSeconds =>
  seconds as UnixSeconds

// The later of two readings of the Solana clock.
export const laterUnixNow = (
  a: UnixSeconds | undefined,
  b: UnixSeconds | undefined,
): UnixSeconds | undefined => {
  if (a === undefined) return b
  if (b === undefined) return a
  return a > b ? a : b
}

type ClockConnection = {
  getAccountInfo: (
    address: PublicKey,
    commitment?: Commitment,
  ) => Promise<{ data: Buffer } | null>
}

// unix_timestamp is the fifth 8-byte field of the clock sysvar account.
const CLOCK_UNIX_TIMESTAMP_OFFSET = 32

const CLOCK_READ_TIMEOUT = 1000 * 5 // 5 seconds

// The time in the clock sysvar account that the connection gives. It gives no
// time when the read fails or does not answer before the timeout.
export const readSolanaUnixNow = async (
  connection: ClockConnection | undefined,
): Promise<UnixSeconds | undefined> => {
  try {
    const clock =
      connection &&
      (await withTimeout(
        connection.getAccountInfo(SYSVAR_CLOCK_PUBKEY, 'confirmed'),
        CLOCK_READ_TIMEOUT,
        'The clock read timed out',
      ))
    return clock && clock.data.length >= CLOCK_UNIX_TIMESTAMP_OFFSET + 8
      ? unixSeconds(
          Number(clock.data.readBigInt64LE(CLOCK_UNIX_TIMESTAMP_OFFSET)),
        )
      : undefined
  } catch {
    return undefined
  }
}

// A position that blockchain-api accepts from the wallet in governance.vote
// and governance.relinquishVote: the wallet owns it, or the wallet holds a
// proxy assignment for it.
export type SentPosition = { mint: PublicKey; held: 'owned' | 'proxied' }

// A position of the governance state: the wallet owns it, or it is proxied to
// the wallet and proxy is the assignment of the wallet.
type GovernancePosition = {
  mint: PublicKey
  isProxiedToMe: boolean
  proxy?: { expirationTime: BN; nextVoter: PublicKey } | null
}

// The positions that the wallet sends in governance.vote. A proxy assignment
// counts only before its expiration time, as in voter_stake_registry
// count_proxy_vote_v0. It does not count while the clock is unknown. It does
// not count when the wallet proxied the position to a next voter.
export const positionsToVote = ({
  positions,
  unixNow,
}: {
  positions: GovernancePosition[]
  unixNow: UnixSeconds | undefined
}): SentPosition[] =>
  positions.flatMap((position): SentPosition[] => {
    if (!position.isProxiedToMe) {
      return [{ mint: position.mint, held: 'owned' }]
    }
    const isCurrent =
      unixNow !== undefined &&
      !!position.proxy &&
      position.proxy.nextVoter.equals(PublicKey.default) &&
      position.proxy.expirationTime.gt(new BN(unixNow))
    return isCurrent ? [{ mint: position.mint, held: 'proxied' }] : []
  })

// The positions that the wallet sends in governance.relinquishVote. A proxy
// assignment counts only before its expiration time: the relinquish clears only
// the proxy marker of the wallet, and after the expiration time
// count_proxy_vote_v0 cannot update the vote of the position or the tally. It
// does not count while the clock is unknown. It counts also when the wallet
// proxied the position to a next voter.
export const positionsToRelinquish = ({
  positions,
  unixNow,
}: {
  positions: GovernancePosition[]
  unixNow: UnixSeconds | undefined
}): SentPosition[] =>
  positions.flatMap((position): SentPosition[] => {
    if (!position.isProxiedToMe) {
      return [{ mint: position.mint, held: 'owned' }]
    }
    const isCurrent =
      unixNow !== undefined &&
      !!position.proxy &&
      position.proxy.expirationTime.gt(new BN(unixNow))
    return isCurrent ? [{ mint: position.mint, held: 'proxied' }] : []
  })

// The choices that one position voted for on the proposal.
export type VoteMarker = { mint: PublicKey; choices: number[] }

const ownedMarkersWithChoice = ({
  choice,
  sent,
  markers,
}: {
  choice: number
  sent: SentPosition[]
  markers: VoteMarker[]
}): VoteMarker[] =>
  markers.filter(
    (marker) =>
      marker.choices.includes(choice) &&
      sent.some(
        (position) =>
          position.held === 'owned' && position.mint.equals(marker.mint),
      ),
  )

// Follows blockchain-api governance.vote, which refuses the request when it
// builds no instruction. It builds one for each owned position that did not
// vote for the choice and has a free choice. It builds one for the proxy marker
// of the wallet when the request holds a proxied position and that marker does
// not have the choice.
export const canVoteChoice = ({
  choice,
  sent,
  markers,
  proxyMarkerChoices,
  maxChoicesPerVoter,
}: {
  choice: number
  sent: SentPosition[]
  markers: VoteMarker[]
  proxyMarkerChoices: number[]
  maxChoicesPerVoter: number
}): boolean =>
  sent.some((position) => {
    if (position.held !== 'owned') return false
    const marker = markers.find((m) => m.mint.equals(position.mint))
    return (
      !marker ||
      (!marker.choices.includes(choice) &&
        marker.choices.length < maxChoicesPerVoter)
    )
  }) ||
  (sent.some((position) => position.held === 'proxied') &&
    !proxyMarkerChoices.includes(choice))

// Follows blockchain-api governance.relinquishVote, which refuses the request
// when it builds no instruction. It builds one for each owned position that
// voted for the choice. It builds one for the proxy marker of the wallet when
// the request holds a proxied position and that marker has the choice.
export const canRelinquishChoice = ({
  choice,
  sent,
  markers,
  proxyMarkerChoices,
}: {
  choice: number
  sent: SentPosition[]
  markers: VoteMarker[]
  proxyMarkerChoices: number[]
}): boolean =>
  ownedMarkersWithChoice({ choice, sent, markers }).length > 0 ||
  (sent.some((position) => position.held === 'proxied') &&
    proxyMarkerChoices.includes(choice))

// On a foreign proposal blockchain-api relinquishes an owned position with
// relinquish_foreign_vote_v0, which removes every choice of the position.
export const relinquishRemovesEveryChoice = ({
  origin,
  choice,
  sent,
  markers,
}: {
  origin: ProposalOrigin
  choice: number
  sent: SentPosition[]
  markers: VoteMarker[]
}): boolean =>
  origin === 'foreign' &&
  ownedMarkersWithChoice({ choice, sent, markers }).some(
    (marker) => marker.choices.length > 1,
  )
