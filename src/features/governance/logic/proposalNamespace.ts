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

// unknown until the registrar and the proposal load, so the screen offers no
// vote before it knows the registrar accepts the proposal.
export type ProposalOrigin = 'unknown' | 'own' | 'foreign'

export const proposalOrigin = ({
  registrar,
  proposal,
}: {
  registrar: { proposalNamespace?: PublicKey } | undefined
  proposal: { namespace: PublicKey } | undefined
}): ProposalOrigin => {
  if (!registrar || !proposal) return 'unknown'
  return registrarAcceptsProposal({
    registrarNamespace: registrar.proposalNamespace,
    proposalNamespace: proposal.namespace,
  })
    ? 'own'
    : 'foreign'
}
