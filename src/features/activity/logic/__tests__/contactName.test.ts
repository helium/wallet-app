import { contactNameOf } from '../contactName'

const ADDRESS = 'BmfPk1dpkv4dFzsAezoZhqWDW5DozG5sbzSNexABsVhN'
// The same first and last four characters, as an address-poisoning look-alike.
const LOOK_ALIKE = 'BmfPzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzsVhN'

describe('contactNameOf', () => {
  const nameOf = contactNameOf([
    { alias: 'Alice', solanaAddress: ADDRESS },
    { alias: 'No Solana address' },
  ])

  it('names the contact whose full address matches', () => {
    expect(nameOf(ADDRESS)).toBe('Alice')
  })

  it('does not name a look-alike of a contact', () => {
    expect(nameOf(LOOK_ALIKE)).toBeUndefined()
  })

  it('gives no name for a contact with a blank alias', () => {
    expect(
      contactNameOf([{ alias: '  ', solanaAddress: ADDRESS }])(ADDRESS),
    ).toBeUndefined()
  })
})
