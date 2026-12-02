import { isSameCenter } from '../utils'

describe('isSameCenter', () => {
  const center = [-122.419418, 37.774929]

  it('matches the same point', () => {
    expect(isSameCenter(center, [...center])).toBe(true)
  })

  it('matches a point that differs within the tolerance', () => {
    expect(isSameCenter(center, [center[0] + 5e-8, center[1] - 5e-8])).toBe(
      true,
    )
  })

  it('rejects a point that differs in longitude beyond the tolerance', () => {
    expect(isSameCenter(center, [center[0] + 1e-6, center[1]])).toBe(false)
  })

  it('rejects a point that differs in latitude beyond the tolerance', () => {
    expect(isSameCenter(center, [center[0], center[1] + 1e-6])).toBe(false)
  })

  it('rejects a point just past the tolerance', () => {
    expect(isSameCenter(center, [center[0] + 2e-7, center[1]])).toBe(false)
  })
})
