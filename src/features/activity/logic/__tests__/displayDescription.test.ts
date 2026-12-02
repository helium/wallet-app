import { displayDescription } from '../displayDescription'

// accountUtils imports this native module; the helper never uses it.
jest.mock('bcrypt-react-native', () => ({}))

const ADDRESS = 'BmfPk1dpkv4dFzsAezoZhqWDW5DozG5sbzSNexABsVhN'

describe('displayDescription', () => {
  it('keeps each address, ellipsized, so no preposition dangles', () => {
    const text = displayDescription(`sent 5 HNT to ${ADDRESS}`)

    expect(text).not.toMatch(/ to$/)
    expect(text).toBe('Sent 5 HNT to BmfP...sVhN')
  })

  it('keeps the case of a leading address', () => {
    const text = displayDescription(
      'hntyVP6YFm1Hg25TN9WGLqM12b8TQmcknKrdu1oxWux transferred 0.1 SOL',
    )

    expect(text.startsWith('hnty...')).toBe(true)
  })
})
