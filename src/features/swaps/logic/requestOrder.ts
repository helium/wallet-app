// Tracks the order of overlapping requests. start() returns a check that is
// true only while no later request has started, so a slow response for an
// earlier amount cannot overwrite the result for the current one.
export const createRequestOrder = () => {
  let latest = 0
  return {
    start: () => {
      latest += 1
      const id = latest
      return () => id === latest
    },
  }
}
