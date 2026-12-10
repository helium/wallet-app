import { Keypair, PublicKey, SYSVAR_CLOCK_PUBKEY } from '@solana/web3.js'
import BN from 'bn.js'
import {
  canRelinquishChoice,
  canVoteChoice,
  laterUnixNow,
  positionsToRelinquish,
  positionsToVote,
  readSolanaUnixNow,
  relinquishRemovesEveryChoice,
  SentPosition,
  unixSeconds,
} from '../votePositions'

const NOW = unixSeconds(1_800_000_000)

const ownedPosition = () => ({
  mint: Keypair.generate().publicKey,
  isProxiedToMe: false,
  proxy: null,
})

const proxiedPosition = ({
  expirationTime,
  nextVoter = PublicKey.default,
}: {
  expirationTime: number
  nextVoter?: PublicKey
}) => ({
  mint: Keypair.generate().publicKey,
  isProxiedToMe: true,
  proxy: { expirationTime: new BN(expirationTime), nextVoter },
})

describe('positionsToVote', () => {
  it('sends a position that the wallet owns', () => {
    const position = ownedPosition()

    expect(positionsToVote({ positions: [position], unixNow: NOW })).toEqual([
      { mint: position.mint, held: 'owned' },
    ])
  })

  it('sends a position proxied to the wallet while the proxy is current', () => {
    const position = proxiedPosition({ expirationTime: NOW + 1 })

    expect(positionsToVote({ positions: [position], unixNow: NOW })).toEqual([
      { mint: position.mint, held: 'proxied' },
    ])
  })

  it('does not send a position whose proxy to the wallet expired', () => {
    const expired = proxiedPosition({ expirationTime: NOW - 1 })
    const expiresNow = proxiedPosition({ expirationTime: NOW })

    expect(
      positionsToVote({ positions: [expired, expiresNow], unixNow: NOW }),
    ).toEqual([])
  })

  it('does not send a proxied position before the clock loads', () => {
    const position = proxiedPosition({ expirationTime: NOW + 1 })

    expect(
      positionsToVote({ positions: [position], unixNow: undefined }),
    ).toEqual([])
  })

  it('does not send a proxied position that has no proxy assignment', () => {
    const position = { ...ownedPosition(), isProxiedToMe: true }

    expect(positionsToVote({ positions: [position], unixNow: NOW })).toEqual([])
  })

  it('sends an owned position that the owner proxied to another wallet', () => {
    const position = {
      ...ownedPosition(),
      proxy: {
        expirationTime: new BN(NOW - 1),
        nextVoter: Keypair.generate().publicKey,
      },
    }

    expect(
      positionsToVote({ positions: [position], unixNow: undefined }),
    ).toEqual([{ mint: position.mint, held: 'owned' }])
  })

  it('does not send a position that the wallet proxied to a next voter', () => {
    const forwarded = proxiedPosition({
      expirationTime: NOW + 60,
      nextVoter: Keypair.generate().publicKey,
    })

    expect(positionsToVote({ positions: [forwarded], unixNow: NOW })).toEqual(
      [],
    )
  })

  it('sends the owned positions and only the current proxied positions', () => {
    const mine = ownedPosition()
    const current = proxiedPosition({ expirationTime: NOW + 60 })
    const expired = proxiedPosition({ expirationTime: NOW - 60 })

    expect(
      positionsToVote({ positions: [mine, current, expired], unixNow: NOW }),
    ).toEqual([
      { mint: mine.mint, held: 'owned' },
      { mint: current.mint, held: 'proxied' },
    ])
  })
})

// The clock sysvar account: slot, epoch start time, epoch, leader schedule
// epoch and unix time. Each field has 8 bytes.
const clockAccount = (unixTime: number) => {
  const data = Buffer.alloc(40)
  data.writeBigUInt64LE(BigInt(412_000_000), 0)
  data.writeBigInt64LE(BigInt(unixTime - 90_000), 8)
  data.writeBigUInt64LE(BigInt(953), 16)
  data.writeBigUInt64LE(BigInt(954), 24)
  data.writeBigInt64LE(BigInt(unixTime), 32)
  return { data }
}

const clockConnection = (unixTime: number) => ({
  getAccountInfo: async (address: PublicKey) =>
    address.equals(SYSVAR_CLOCK_PUBKEY) ? clockAccount(unixTime) : null,
})

const failedConnection = {
  getAccountInfo: async (): Promise<null> => {
    throw new Error('failed to fetch')
  },
}

describe('readSolanaUnixNow', () => {
  it('gives the unix time of the clock sysvar account', async () => {
    expect(await readSolanaUnixNow(clockConnection(1_800_000_123))).toBe(
      1_800_000_123,
    )
  })

  it('gives no time when the read fails', async () => {
    expect(await readSolanaUnixNow(failedConnection)).toBeUndefined()
  })

  it('gives no time when the account is missing', async () => {
    expect(
      await readSolanaUnixNow({ getAccountInfo: async () => null }),
    ).toBeUndefined()
  })

  it('gives no time when the account does not hold a clock', async () => {
    expect(
      await readSolanaUnixNow({
        getAccountInfo: async () => ({ data: Buffer.alloc(8) }),
      }),
    ).toBeUndefined()
  })

  it('gives no time without a connection', async () => {
    expect(await readSolanaUnixNow(undefined)).toBeUndefined()
  })

  describe('with a read that does not answer', () => {
    beforeEach(() => {
      jest.useFakeTimers()
    })

    afterEach(() => {
      jest.useRealTimers()
    })

    it('gives no time after 5 seconds', async () => {
      let result: number | undefined | 'pending' = 'pending'
      readSolanaUnixNow({
        getAccountInfo: () => new Promise<null>(() => undefined),
      }).then((unixNow) => {
        result = unixNow
      })

      await jest.advanceTimersByTimeAsync(4_999)
      expect(result).toBe('pending')
      await jest.advanceTimersByTimeAsync(1)
      expect(result).toBeUndefined()
    })
  })
})

describe('laterUnixNow', () => {
  it('gives the later of two times', () => {
    expect(laterUnixNow(NOW, unixSeconds(NOW + 60))).toBe(NOW + 60)
    expect(laterUnixNow(unixSeconds(NOW + 60), NOW)).toBe(NOW + 60)
  })

  it('gives the known time when the other time is unknown', () => {
    expect(laterUnixNow(NOW, undefined)).toBe(NOW)
    expect(laterUnixNow(undefined, NOW)).toBe(NOW)
  })

  it('gives no time when both times are unknown', () => {
    expect(laterUnixNow(undefined, undefined)).toBeUndefined()
  })
})

describe('positionsToRelinquish', () => {
  it('sends a position that the wallet owns', () => {
    const position = ownedPosition()

    expect(
      positionsToRelinquish({ positions: [position], unixNow: NOW }),
    ).toEqual([{ mint: position.mint, held: 'owned' }])
  })

  it('sends a position proxied to the wallet while the proxy is current', () => {
    const position = proxiedPosition({ expirationTime: NOW + 1 })

    expect(
      positionsToRelinquish({ positions: [position], unixNow: NOW }),
    ).toEqual([{ mint: position.mint, held: 'proxied' }])
  })

  it('does not send a position whose proxy to the wallet expired', () => {
    const expired = proxiedPosition({ expirationTime: NOW - 1 })
    const expiresNow = proxiedPosition({ expirationTime: NOW })

    expect(
      positionsToRelinquish({ positions: [expired, expiresNow], unixNow: NOW }),
    ).toEqual([])
  })

  it('does not send a proxied position before the clock loads', () => {
    const position = proxiedPosition({ expirationTime: NOW + 1 })

    expect(
      positionsToRelinquish({ positions: [position], unixNow: undefined }),
    ).toEqual([])
  })

  it('sends the owned positions and no proxied position when the clock read fails', async () => {
    const mine = ownedPosition()
    const current = proxiedPosition({ expirationTime: NOW + 60 })

    expect(
      positionsToRelinquish({
        positions: [mine, current],
        unixNow: await readSolanaUnixNow(failedConnection),
      }),
    ).toEqual([{ mint: mine.mint, held: 'owned' }])
  })

  it('sends a position proxied to the wallet that is current at the time of the clock read', async () => {
    const current = proxiedPosition({ expirationTime: NOW + 60 })
    const expired = proxiedPosition({ expirationTime: NOW - 60 })

    expect(
      positionsToRelinquish({
        positions: [current, expired],
        unixNow: await readSolanaUnixNow(clockConnection(NOW)),
      }),
    ).toEqual([{ mint: current.mint, held: 'proxied' }])
  })

  it('sends a position that the wallet proxied to a next voter while the proxy is current', () => {
    const position = proxiedPosition({
      expirationTime: NOW + 60,
      nextVoter: Keypair.generate().publicKey,
    })

    expect(
      positionsToRelinquish({ positions: [position], unixNow: NOW }),
    ).toEqual([{ mint: position.mint, held: 'proxied' }])
  })

  it('does not send a proxied position that has no proxy assignment', () => {
    const position = { ...ownedPosition(), isProxiedToMe: true }

    expect(
      positionsToRelinquish({ positions: [position], unixNow: NOW }),
    ).toEqual([])
  })
})

const sent = (held: SentPosition['held']): SentPosition => ({
  mint: Keypair.generate().publicKey,
  held,
})

// blockchain-api vote refuses with ALL_POSITIONS_SKIPPED when it builds no
// instruction. These tests follow its rule.
describe('canVoteChoice', () => {
  it('is true when an owned position has no vote marker', () => {
    expect(
      canVoteChoice({
        choice: 1,
        sent: [sent('owned')],
        markers: [],
        proxyMarkerChoices: [],
        maxChoicesPerVoter: 1,
      }),
    ).toBe(true)
  })

  it('is true when an owned position voted for another choice and has a free choice', () => {
    const position = sent('owned')

    expect(
      canVoteChoice({
        choice: 1,
        sent: [position],
        markers: [{ mint: position.mint, choices: [0] }],
        proxyMarkerChoices: [],
        maxChoicesPerVoter: 2,
      }),
    ).toBe(true)
  })

  it('is false when the owned position voted for the choice', () => {
    const position = sent('owned')

    expect(
      canVoteChoice({
        choice: 1,
        sent: [position],
        markers: [{ mint: position.mint, choices: [1] }],
        proxyMarkerChoices: [],
        maxChoicesPerVoter: 2,
      }),
    ).toBe(false)
  })

  it('is false when the owned position has no free choice', () => {
    const position = sent('owned')

    expect(
      canVoteChoice({
        choice: 1,
        sent: [position],
        markers: [{ mint: position.mint, choices: [0] }],
        proxyMarkerChoices: [],
        maxChoicesPerVoter: 1,
      }),
    ).toBe(false)
  })

  it('is true when a proxied position is sent and the wallet proxy did not vote for the choice', () => {
    expect(
      canVoteChoice({
        choice: 1,
        sent: [sent('proxied')],
        markers: [],
        proxyMarkerChoices: [0],
        maxChoicesPerVoter: 2,
      }),
    ).toBe(true)
  })

  it('is false when a proxied position is sent and the wallet proxy voted for the choice', () => {
    expect(
      canVoteChoice({
        choice: 1,
        sent: [sent('proxied')],
        markers: [],
        proxyMarkerChoices: [1],
        maxChoicesPerVoter: 2,
      }),
    ).toBe(false)
  })

  it('is false when the owned positions voted for the choice and no proxied position is sent', () => {
    const position = sent('owned')

    expect(
      canVoteChoice({
        choice: 1,
        sent: [position],
        markers: [{ mint: position.mint, choices: [1] }],
        proxyMarkerChoices: [],
        maxChoicesPerVoter: 2,
      }),
    ).toBe(false)
  })

  it('is false when no position is sent', () => {
    expect(
      canVoteChoice({
        choice: 1,
        sent: [],
        markers: [],
        proxyMarkerChoices: [],
        maxChoicesPerVoter: 2,
      }),
    ).toBe(false)
  })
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

  it('is false when the wallet proxy voted for the choice and every proxy to the wallet expired', () => {
    const expired = proxiedPosition({ expirationTime: NOW - 1 })

    expect(
      canRelinquishChoice({
        choice: 1,
        sent: positionsToRelinquish({ positions: [expired], unixNow: NOW }),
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

// On a foreign proposal blockchain-api builds relinquish_foreign_vote_v0 for an
// owned position. It removes every choice of the position.
describe('relinquishRemovesEveryChoice', () => {
  it('is true on a foreign proposal when the owned position voted for more than one choice', () => {
    const position = sent('owned')

    expect(
      relinquishRemovesEveryChoice({
        origin: 'foreign',
        choice: 1,
        sent: [position],
        markers: [{ mint: position.mint, choices: [0, 1] }],
      }),
    ).toBe(true)
  })

  it('is false on a foreign proposal when the owned position voted only for the choice', () => {
    const position = sent('owned')

    expect(
      relinquishRemovesEveryChoice({
        origin: 'foreign',
        choice: 1,
        sent: [position],
        markers: [{ mint: position.mint, choices: [1] }],
      }),
    ).toBe(false)
  })

  it('is false on a proposal of the registrar namespace', () => {
    const position = sent('owned')

    expect(
      relinquishRemovesEveryChoice({
        origin: 'own',
        choice: 1,
        sent: [position],
        markers: [{ mint: position.mint, choices: [0, 1] }],
      }),
    ).toBe(false)
  })

  it('is false when the position with more than one choice did not vote for the choice', () => {
    const position = sent('owned')
    const other = sent('owned')

    expect(
      relinquishRemovesEveryChoice({
        origin: 'foreign',
        choice: 1,
        sent: [position, other],
        markers: [
          { mint: position.mint, choices: [1] },
          { mint: other.mint, choices: [0, 2] },
        ],
      }),
    ).toBe(false)
  })

  it('is false when only a proxied position voted for more than one choice', () => {
    const position = sent('proxied')

    expect(
      relinquishRemovesEveryChoice({
        origin: 'foreign',
        choice: 1,
        sent: [position],
        markers: [{ mint: position.mint, choices: [0, 1] }],
      }),
    ).toBe(false)
  })
})
