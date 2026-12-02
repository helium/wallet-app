import i18next from 'i18next'
import en from '../../../../locales/en'
import { EnrichedTransaction } from '../../../../types/solana'
import { activityDescriptionOf } from '../activityDescription'

// accountUtils imports this native module; the helper never uses it.
jest.mock('bcrypt-react-native', () => ({}))

const i18n = i18next.createInstance()
i18n.init({ lng: 'en', resources: { en: { translation: en } } })

const WALLET = '73zsmmqCXjvHHhNSib26Y8p3jYiH3UUuyKv71RJDnctW'
const PAYEE = 'BmfPk1dpkv4dFzsAezoZhqWDW5DozG5sbzSNexABsVhN'
const HNT_MINT = 'hntyVP6YFm1Hg25TN9WGLqM12b8TQmcknKrdu1oxWux'

const send = {
  signature: 'sig',
  type: 'TRANSFER',
  description: `${WALLET} transferred 5 HNT to ${PAYEE}`,
  signers: [WALLET],
  events: {},
  nativeTransfers: [],
  tokenTransfers: [
    {
      fromUserAccount: WALLET,
      toUserAccount: PAYEE,
      fromTokenAccount: 'from-ata',
      toTokenAccount: 'to-ata',
      tokenAmount: 5,
      decimals: 8,
      mint: HNT_MINT,
    },
  ],
} as unknown as EnrichedTransaction

const descriptionWith = (
  overrides: Partial<Parameters<typeof activityDescriptionOf>[0]>,
) =>
  activityDescriptionOf({
    transaction: send,
    wallet: WALLET,
    isDevnet: false,
    nameOf: (address) => (address === PAYEE ? 'Alice' : undefined),
    t: i18n.t,
    ...overrides,
  })

describe('activityDescriptionOf', () => {
  it('builds the description with the contact name', () => {
    expect(descriptionWith({})).toBe(
      `Sent ${(5).toLocaleString()} HNT to Alice`,
    )
  })

  it('keeps the Enhanced description on devnet', () => {
    expect(descriptionWith({ isDevnet: true })).toBe(
      '73zs...nctW transferred 5 HNT to BmfP...sVhN',
    )
  })

  it('keeps the Enhanced description with no wallet', () => {
    expect(descriptionWith({ wallet: undefined })).toContain(
      'transferred 5 HNT',
    )
  })

  it('gives a signature-only row no description', () => {
    expect(
      descriptionWith({
        transaction: {
          signature: 'sig',
          slot: 1,
          err: null,
          memo: null,
          blockTime: 1,
        },
      }),
    ).toBe('')
  })
})
