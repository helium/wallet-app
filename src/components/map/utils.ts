import { Position } from '@turf/helpers'
import { ViewProps } from 'react-native'

export const MIN_MAP_ZOOM = 2
export const MAX_MAP_ZOOM = 18

export const INITIAL_MAP_VIEW_STATE: {
  centerCoordinate: [number, number]
  zoomLevel: number
  animationDuration: number
} = {
  centerCoordinate: [-122.419418, 37.774929],
  zoomLevel: 12,
  animationDuration: 500,
}

export const MAP_CONTAINER_STYLE: ViewProps['style'] = {
  flex: 1,
  height: '100%',
  width: '100%',
  overflow: 'hidden',
  position: 'relative',
  backgroundColor: 'rgb(19,24,37)',
}

// Degrees; how far the live centre may sit from a region event's centre.
const CENTER_MATCH_TOLERANCE = 1e-7

export const isSameCenter = (a: Position, b: Position) =>
  Math.abs(a[0] - b[0]) <= CENTER_MATCH_TOLERANCE &&
  Math.abs(a[1] - b[1]) <= CENTER_MATCH_TOLERANCE

export type InstantCameraStop = {
  centerCoordinate: Position
  zoomLevel: number
  animationDuration: 0
}

// Overwrite the camera's stored stop with where the user left the map, then
// run the caller's handler.
export const keepStopAtUserCenter = async ({
  getCenter,
  setCamera,
  center,
  zoomLevel,
  onDone,
}: {
  getCenter: () => Promise<Position>
  setCamera: (stop: InstantCameraStop) => void
  center: Position
  zoomLevel: number
  onDone: () => void
}) => {
  try {
    // A programmatic move started after this debounced event; leave it alone.
    if (isSameCenter(await getCenter(), center)) {
      setCamera({ centerCoordinate: center, zoomLevel, animationDuration: 0 })
    }
  } catch (error) {
    console.warn('Failed to keep the camera stop at the user position', error)
  } finally {
    // Run the caller's handler only after the overwrite lands, so a
    // re-render it triggers cannot re-apply the stale stop first.
    onDone()
  }
}
