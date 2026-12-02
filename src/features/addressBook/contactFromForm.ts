import { heliumAddressFromSolAddress } from '@helium/spl-utils'
import { CSAccount } from '../../storage/cloudStorage'
import { accountNetType } from '../../utils/accountUtils'

// The contact that the add and edit forms save. The form takes a Solana
// address. The activity screens look a contact up by its Solana address.
export const contactFromForm = (
  solanaAddress: string,
  alias: string,
): CSAccount => ({
  address: heliumAddressFromSolAddress(solanaAddress),
  solanaAddress,
  alias,
  netType: accountNetType(solanaAddress),
})

// True when a contact other than `own` already has this Solana address. The
// store keys contacts by address, so saving a second one would let a later
// delete or edit remove both.
export const addressHeldByOther = (
  contacts: Pick<CSAccount, 'address' | 'solanaAddress'>[],
  solanaAddress: string,
  own?: Pick<CSAccount, 'address'>,
) =>
  contacts.some(
    (c) => c.solanaAddress === solanaAddress && c.address !== own?.address,
  )

// True when the form still holds the contact's saved Solana address and
// alias, so there is nothing to save.
export const formUnchanged = (
  contact: CSAccount | undefined,
  solanaAddress: string,
  alias: string,
): boolean =>
  alias === contact?.alias && solanaAddress === contact?.solanaAddress
