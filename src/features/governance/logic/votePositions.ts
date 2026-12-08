import { PublicKey } from '@solana/web3.js'
import BN from 'bn.js'
import { ProposalOrigin } from './proposalNamespace'

// Seconds since the Unix epoch on the Solana clock.
export type UnixSeconds = number & { readonly unit: 'UnixSeconds' }

export const unixSeconds = (seconds: number): UnixSeconds =>
  seconds as UnixSeconds

// A position that blockchain-api accepts from the wallet in governance.vote
// and governance.relinquishVote: the wallet owns it, or the wallet holds a
// proxy assignment for it.
export type SentPosition = { mint: PublicKey; held: 'owned' | 'proxied' }

// A proxy assignment counts only before its expiration time, as in
// voter_stake_registry count_proxy_vote_v0. It does not count while the clock
// is unknown.
export const positionsToSend = ({
  positions,
  unixNow,
}: {
  positions: {
    mint: PublicKey
    isProxiedToMe: boolean
    proxy?: { expirationTime: BN } | null
  }[]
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
