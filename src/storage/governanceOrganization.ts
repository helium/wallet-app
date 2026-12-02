import { organizationKey } from '@helium/organization-sdk'
import { PublicKey } from '@solana/web3.js'

export type GovNetwork = 'hnt' | 'mobile' | 'iot'

// The organization PDA is seeded with the network name, not the network id.
export const networkToName: { [K in GovNetwork]: string } = {
  hnt: 'Helium',
  mobile: 'Helium MOBILE',
  iot: 'Helium IOT',
}

export const governanceOrganization = (network: GovNetwork): PublicKey =>
  organizationKey(networkToName[network])[0]
