import { resolveAssertCenter } from '../assertCenter'

describe('resolveAssertCenter', () => {
  const fallback = [-122.4, 37.7]

  it('returns the live centre when the map read resolves', async () => {
    const live = [-122.5, 37.8]
    await expect(
      resolveAssertCenter({ getCenter: async () => live, fallback }),
    ).resolves.toEqual(live)
  })

  it('returns the fallback when the map is not mounted', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
    await expect(resolveAssertCenter({ fallback })).resolves.toEqual(fallback)
    expect(warn).not.toHaveBeenCalled()
    warn.mockRestore()
  })

  it('returns the fallback when the map read rejects', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
    await expect(
      resolveAssertCenter({
        getCenter: () => Promise.reject(new Error('map gone')),
        fallback,
      }),
    ).resolves.toEqual(fallback)
    warn.mockRestore()
  })
})
