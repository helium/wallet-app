import { CSAccount } from '../../../storage/cloudStorage'

// The name of the contact whose full Solana address matches. A look-alike
// that shares only the start and end of the address gets no name, and so does
// a contact with a blank alias.
export const contactNameOf =
  (contacts: Pick<CSAccount, 'alias' | 'solanaAddress'>[]) =>
  (address: string) =>
    contacts
      .find(({ solanaAddress }) => solanaAddress === address)
      ?.alias?.trim() || undefined
