import { PublicKey } from '@solana/web3.js'

// voter_stake_registry refuses a vote (error 6065) when the registrar names a
// proposal namespace and the proposal is from another namespace. The default
// key accepts every namespace. registrarNamespace is undefined when the
// registrar was decoded with an on-chain IDL from before the field.
export const registrarAcceptsProposal = ({
  registrarNamespace,
  proposalNamespace,
}: {
  registrarNamespace: PublicKey | undefined
  proposalNamespace: PublicKey
}): boolean =>
  !registrarNamespace ||
  registrarNamespace.equals(PublicKey.default) ||
  registrarNamespace.equals(proposalNamespace)
