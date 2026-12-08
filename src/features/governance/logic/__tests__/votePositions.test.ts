import { Keypair } from '@solana/web3.js'
import BN from 'bn.js'
import {
  canRelinquishChoice,
  positionsToSend,
  SentPosition,
  unixSeconds,
} from '../votePositions'

const NOW = unixSeconds(1_800_000_000)

const ownedPosition = () => ({
  mint: Keypair.generate().publicKey,
  isProxiedToMe: false,
  proxy: null,
})

const proxiedPosition = ({ expirationTime }: { expirationTime: number }) => ({
  mint: Keypair.generate().publicKey,
  isProxiedToMe: true,
  proxy: { expirationTime: new BN(expirationTime) },
})

describe('positionsToSend', () => {
  it('sends a position that the wallet owns', () => {
    const position = ownedPosition()

    expect(positionsToSend({ positions: [position], unixNow: NOW })).toEqual([
      { mint: position.mint, held: 'owned' },
    ])
  })

  it('sends a position proxied to the wallet while the proxy is current', () => {
    const position = proxiedPosition({ expirationTime: NOW + 1 })

    expect(positionsToSend({ positions: [position], unixNow: NOW })).toEqual([
      { mint: position.mint, held: 'proxied' },
    ])
  })

  it('does not send a position whose proxy to the wallet expired', () => {
    const expired = proxiedPosition({ expirationTime: NOW - 1 })
    const expiresNow = proxiedPosition({ expirationTime: NOW })

    expect(
      positionsToSend({ positions: [expired, expiresNow], unixNow: NOW }),
    ).toEqual([])
  })

  it('does not send a proxied position before the clock loads', () => {
    const position = proxiedPosition({ expirationTime: NOW + 1 })

    expect(
      positionsToSend({ positions: [position], unixNow: undefined }),
    ).toEqual([])
  })

  it('does not send a proxied position that has no proxy assignment', () => {
    const position = { ...ownedPosition(), isProxiedToMe: true }

    expect(positionsToSend({ positions: [position], unixNow: NOW })).toEqual([])
  })

  it('sends an owned position that the owner proxied to another wallet', () => {
    const position = {
      ...ownedPosition(),
      proxy: { expirationTime: new BN(NOW - 1) },
    }

    expect(
      positionsToSend({ positions: [position], unixNow: undefined }),
    ).toEqual([{ mint: position.mint, held: 'owned' }])
  })

  it('sends the owned positions and only the current proxied positions', () => {
    const mine = ownedPosition()
    const current = proxiedPosition({ expirationTime: NOW + 60 })
    const expired = proxiedPosition({ expirationTime: NOW - 60 })

    expect(
      positionsToSend({ positions: [mine, current, expired], unixNow: NOW }),
    ).toEqual([
      { mint: mine.mint, held: 'owned' },
      { mint: current.mint, held: 'proxied' },
    ])
  })
})

const sent = (held: SentPosition['held']): SentPosition => ({
  mint: Keypair.generate().publicKey,
  held,
})

// blockchain-api relinquishVote refuses with "No votes to relinquish" when it
// builds no instruction. These tests follow its rule.
describe('canRelinquishChoice', () => {
  it('is true when an owned position voted for the choice', () => {
    const position = sent('owned')

    expect(
      canRelinquishChoice({
        choice: 1,
        sent: [position],
        markers: [{ mint: position.mint, choices: [0, 1] }],
        proxyMarkerChoices: [],
      }),
    ).toBe(true)
  })

  it('is false when the owned positions voted only for other choices', () => {
    const position = sent('owned')

    expect(
      canRelinquishChoice({
        choice: 1,
        sent: [position],
        markers: [{ mint: position.mint, choices: [0] }],
        proxyMarkerChoices: [],
      }),
    ).toBe(false)
  })

  it('is true when the wallet proxy voted for the choice and a proxied position is sent', () => {
    expect(
      canRelinquishChoice({
        choice: 1,
        sent: [sent('proxied')],
        markers: [],
        proxyMarkerChoices: [1],
      }),
    ).toBe(true)
  })

  it('is false when the wallet proxy voted for the choice and no proxied position is sent', () => {
    expect(
      canRelinquishChoice({
        choice: 1,
        sent: [sent('owned')],
        markers: [],
        proxyMarkerChoices: [1],
      }),
    ).toBe(false)
  })

  it('is false when the wallet proxy voted only for other choices', () => {
    expect(
      canRelinquishChoice({
        choice: 1,
        sent: [sent('proxied')],
        markers: [],
        proxyMarkerChoices: [0],
      }),
    ).toBe(false)
  })

  it('is false when only the vote marker of a proxied position has the choice', () => {
    const position = sent('proxied')

    expect(
      canRelinquishChoice({
        choice: 1,
        sent: [position],
        markers: [{ mint: position.mint, choices: [1] }],
        proxyMarkerChoices: [],
      }),
    ).toBe(false)
  })

  it('is false when the position that voted for the choice is not sent', () => {
    expect(
      canRelinquishChoice({
        choice: 1,
        sent: [sent('owned')],
        markers: [{ mint: Keypair.generate().publicKey, choices: [1] }],
        proxyMarkerChoices: [],
      }),
    ).toBe(false)
  })

  it('is false when no position has a vote marker', () => {
    expect(
      canRelinquishChoice({
        choice: 1,
        sent: [sent('owned')],
        markers: [],
        proxyMarkerChoices: [],
      }),
    ).toBe(false)
  })
})
