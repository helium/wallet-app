import { NetTypes } from '@helium/address'
import {
  addressHeldByOther,
  contactFromForm,
  formUnchanged,
} from '../contactFromForm'
import { contactNameOf } from '../../activity/logic/contactName'

// accountUtils imports this native module; the helper never uses it.
jest.mock('bcrypt-react-native', () => ({}))

const SOLANA_ADDRESS = 'BmfPk1dpkv4dFzsAezoZhqWDW5DozG5sbzSNexABsVhN'
const HELIUM_ADDRESS = '14ADk9QkghXKN3XtvjcvC78XRGDJ2STYngbqNwdfKceec4MnMqV'
const OTHER_ADDRESS = '73zsmmqCXjvHHhNSib26Y8p3jYiH3UUuyKv71RJDnctW'

describe('contactFromForm', () => {
  it('saves the Solana address and its Helium address', () => {
    expect(contactFromForm(SOLANA_ADDRESS, 'Alice')).toEqual({
      address: HELIUM_ADDRESS,
      solanaAddress: SOLANA_ADDRESS,
      alias: 'Alice',
      netType: NetTypes.MAINNET,
    })
  })

  it('gives a contact the activity screens can name', () => {
    expect(
      contactNameOf([contactFromForm(SOLANA_ADDRESS, 'Alice')])(SOLANA_ADDRESS),
    ).toBe('Alice')
  })
})

describe('addressHeldByOther', () => {
  const alice = contactFromForm(SOLANA_ADDRESS, 'Alice')
  const bob = contactFromForm(OTHER_ADDRESS, 'Bob')

  it('finds an address that another contact holds', () => {
    expect(addressHeldByOther([alice, bob], OTHER_ADDRESS, alice)).toBe(true)
  })

  it('lets a contact keep its own address', () => {
    expect(addressHeldByOther([alice, bob], SOLANA_ADDRESS, alice)).toBe(false)
  })

  it('finds a held address for a new contact', () => {
    expect(addressHeldByOther([alice], SOLANA_ADDRESS)).toBe(true)
  })
})

describe('formUnchanged', () => {
  const alice = contactFromForm(SOLANA_ADDRESS, 'Alice')

  it('is unchanged for the same Solana address and alias', () => {
    expect(formUnchanged(alice, SOLANA_ADDRESS, 'Alice')).toBe(true)
  })

  it('is changed when the alias changes', () => {
    expect(formUnchanged(alice, SOLANA_ADDRESS, 'Bob')).toBe(false)
  })

  it('is changed when the Solana address changes', () => {
    expect(formUnchanged(alice, OTHER_ADDRESS, 'Alice')).toBe(false)
  })

  it('does not take the Helium address as the Solana address', () => {
    expect(formUnchanged(alice, alice.address, 'Alice')).toBe(false)
  })

  it('is changed when there is no contact', () => {
    expect(formUnchanged(undefined, SOLANA_ADDRESS, 'Alice')).toBe(false)
  })
})
