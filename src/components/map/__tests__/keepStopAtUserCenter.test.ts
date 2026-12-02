import { keepStopAtUserCenter } from '../utils'

describe('keepStopAtUserCenter', () => {
  const center = [-122.419418, 37.774929]
  const zoomLevel = 14
  let calls: string[]

  beforeEach(() => {
    calls = []
    jest.spyOn(console, 'warn').mockImplementation(() => {})
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  const run = ({
    getCenter,
    setCamera = jest.fn(() => {
      calls.push('setCamera')
    }),
  }: {
    getCenter: () => Promise<number[]>
    setCamera?: jest.Mock
  }) => {
    const onDone = jest.fn(() => {
      calls.push('onDone')
    })
    return {
      setCamera,
      onDone,
      done: keepStopAtUserCenter({
        getCenter,
        setCamera,
        center,
        zoomLevel,
        onDone,
      }),
    }
  }

  it('sets the stop to the event centre before the caller runs', async () => {
    const { setCamera, onDone, done } = run({
      getCenter: async () => [...center],
    })
    await done

    expect(setCamera).toHaveBeenCalledWith({
      centerCoordinate: center,
      zoomLevel,
      animationDuration: 0,
    })
    expect(onDone).toHaveBeenCalledTimes(1)
    expect(calls).toEqual(['setCamera', 'onDone'])
  })

  it('skips the stop when the live centre has moved on', async () => {
    const { setCamera, onDone, done } = run({
      getCenter: async () => [center[0] + 1e-3, center[1]],
    })
    await done

    expect(setCamera).not.toHaveBeenCalled()
    expect(onDone).toHaveBeenCalledTimes(1)
  })

  it('still runs the caller when reading the centre fails', async () => {
    const { setCamera, onDone, done } = run({
      getCenter: () => Promise.reject(new Error('no centre')),
    })
    await expect(done).resolves.toBeUndefined()

    expect(setCamera).not.toHaveBeenCalled()
    expect(onDone).toHaveBeenCalledTimes(1)
    expect(console.warn).toHaveBeenCalledTimes(1)
  })

  it('still runs the caller when setting the camera throws', async () => {
    const { onDone, done } = run({
      getCenter: async () => [...center],
      setCamera: jest.fn(() => {
        throw new Error('no camera')
      }),
    })
    await expect(done).resolves.toBeUndefined()

    expect(onDone).toHaveBeenCalledTimes(1)
    expect(console.warn).toHaveBeenCalledTimes(1)
  })
})
