import { createRequestOrder } from '../requestOrder'

describe('createRequestOrder', () => {
  it('marks only the last request started as current', () => {
    const order = createRequestOrder()
    const first = order.start()
    const second = order.start()

    expect(first()).toBe(false)
    expect(second()).toBe(true)
  })

  it('keeps a lone request current', () => {
    const isCurrent = createRequestOrder().start()
    expect(isCurrent()).toBe(true)
  })

  it('keeps separate orders apart', () => {
    const a = createRequestOrder()
    const b = createRequestOrder()
    const fromA = a.start()
    b.start()

    expect(fromA()).toBe(true)
  })
})
