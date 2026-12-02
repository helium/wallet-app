// The map centre in screen state lags the visible map by the region-change
// debounces, so read the live centre when the map is mounted. A failed read
// falls back to the last known centre instead of blocking the assert.
export const resolveAssertCenter = async ({
  getCenter,
  fallback,
}: {
  getCenter?: () => Promise<number[]>
  fallback: number[]
}): Promise<number[]> => {
  if (!getCenter) return fallback
  try {
    return await getCenter()
  } catch (error) {
    console.warn('Failed to read the live map centre', error)
    return fallback
  }
}
