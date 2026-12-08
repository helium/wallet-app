import { Keypair, PublicKey } from '@solana/web3.js'
import { proposalOrigin, registrarAcceptsProposal } from '../proposalNamespace'

describe('registrarAcceptsProposal', () => {
  const organization = Keypair.generate().publicKey

  it('refuses a proposal from another namespace', () => {
    expect(
      registrarAcceptsProposal({
        registrarNamespace: organization,
        proposalNamespace: Keypair.generate().publicKey,
      }),
    ).toBe(false)
  })

  it('accepts a proposal from its namespace', () => {
    expect(
      registrarAcceptsProposal({
        registrarNamespace: organization,
        proposalNamespace: new PublicKey(organization.toBase58()),
      }),
    ).toBe(true)
  })

  it('accepts every proposal when its namespace is the default key', () => {
    expect(
      registrarAcceptsProposal({
        registrarNamespace: PublicKey.default,
        proposalNamespace: organization,
      }),
    ).toBe(true)
  })

  it('accepts every proposal when the registrar has no namespace field', () => {
    expect(
      registrarAcceptsProposal({
        registrarNamespace: undefined,
        proposalNamespace: organization,
      }),
    ).toBe(true)
  })
})

describe('proposalOrigin', () => {
  const organization = Keypair.generate().publicKey

  it('is unknown until the registrar loads', () => {
    expect(
      proposalOrigin({
        registrar: undefined,
        proposal: { namespace: organization },
      }),
    ).toBe('unknown')
  })

  it('is unknown until the proposal loads', () => {
    expect(
      proposalOrigin({
        registrar: { proposalNamespace: organization },
        proposal: undefined,
      }),
    ).toBe('unknown')
  })

  it('is foreign when the registrar refuses the namespace', () => {
    expect(
      proposalOrigin({
        registrar: { proposalNamespace: organization },
        proposal: { namespace: Keypair.generate().publicKey },
      }),
    ).toBe('foreign')
  })

  it('is own when the registrar accepts the namespace', () => {
    expect(
      proposalOrigin({
        registrar: { proposalNamespace: organization },
        proposal: { namespace: organization },
      }),
    ).toBe('own')
  })
})
