import { GovNetwork, governanceOrganization } from '../governanceOrganization'

// Mainnet organization accounts owned by the organization program.
const ORGANIZATIONS: [GovNetwork, string][] = [
  ['hnt', '3tGYboYbWSPXPbtHjLLuem7e8tNhUgvrWaNKz7GXCWGc'],
  ['mobile', '9QdFeMMQtopET2xgQ5sfzYPjZNvhoNzv9qjwdpMMTNq7'],
  ['iot', '8ExE1LtY5yrjP3YyGLRwqnzByuzLv8sTw5ysQFvwxZX2'],
]

describe('governanceOrganization', () => {
  it.each(ORGANIZATIONS)(
    'derives the %s organization from the network name',
    (network, expected) => {
      expect(governanceOrganization(network).toBase58()).toBe(expected)
    },
  )
})
