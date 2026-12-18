import type { LatLng } from '@/types'

const EARTH_RADIUS_M = 6371008.8

/** Great-circle distance in meters (haversine). */
export function distanceM(a: LatLng, b: LatLng): number {
  const rad = Math.PI / 180
  const dLat = (b.lat - a.lat) * rad
  const dLng = (b.lng - a.lng) * rad
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(s)))
}

/** Total length of a polyline of LatLng points. */
export function polylineLengthM(points: LatLng[]): number {
  let total = 0
  for (let i = 1; i < points.length; i++) total += distanceM(points[i - 1]!, points[i]!)
  return total
}

/**
 * Initial bearing from a to b, degrees in [0, 360), 0 = north.
 */
export function bearingDeg(a: LatLng, b: LatLng): number {
  const rad = Math.PI / 180
  const y = Math.sin((b.lng - a.lng) * rad) * Math.cos(b.lat * rad)
  const x =
    Math.cos(a.lat * rad) * Math.sin(b.lat * rad) -
    Math.sin(a.lat * rad) * Math.cos(b.lat * rad) * Math.cos((b.lng - a.lng) * rad)
  return (Math.atan2(y, x) / rad + 360) % 360
}

/** Shortest signed difference b - a in degrees, in (-180, 180]. */
export function angleDelta(a: number, b: number): number {
  let d = ((b - a + 540) % 360) - 180
  if (d === -180) d = 180
  return d
}

/** Compass point name for a bearing, e.g. 22 -> "NNE". */
export function compassPoint(bearing: number): string {
  const points = [
    'N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE',
    'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW',
  ]
  return points[Math.round(((bearing % 360) + 360) % 360 / 22.5) % 16]!
}

/** Format meters for UI: "450 m", "1.2 km". */
export function formatDistance(m: number): string {
  if (m < 1000) return `${Math.round(m)} m`
  return `${(m / 1000).toFixed(1)} km`
}

/** Format seconds for UI: "4 min", "1 h 10 min". */
export function formatDuration(s: number): string {
  const min = Math.round(s / 60)
  if (min < 60) return `${Math.max(1, min)} min`
  return `${Math.floor(min / 60)} h ${min % 60} min`
}

/** Project lat/lng to local planar meters around an origin (equirectangular). */
export function toLocalMeters(p: LatLng, origin: LatLng): { x: number; y: number } {
  const rad = Math.PI / 180
  const x = (p.lng - origin.lng) * rad * EARTH_RADIUS_M * Math.cos(origin.lat * rad)
  const y = (p.lat - origin.lat) * rad * EARTH_RADIUS_M
  return { x, y }
}

/** Inverse of toLocalMeters. */
export function fromLocalMeters(v: { x: number; y: number }, origin: LatLng): LatLng {
  const rad = Math.PI / 180
  return {
    lat: origin.lat + v.y / (EARTH_RADIUS_M * rad),
    lng: origin.lng + v.x / (EARTH_RADIUS_M * rad * Math.cos(origin.lat * rad)),
  }
}

/** Point-to-segment distance in meters plus the closest point. */
export function pointToSegmentM(
  p: LatLng,
  a: LatLng,
  b: LatLng,
): { distanceM: number; closest: LatLng } {
  const P = toLocalMeters(p, a)
  const B = toLocalMeters(b, a)
  const len2 = B.x * B.x + B.y * B.y
  let t = len2 === 0 ? 0 : (P.x * B.x + P.y * B.y) / len2
  t = Math.max(0, Math.min(1, t))
  const closestLocal = { x: t * B.x, y: t * B.y }
  const dx = P.x - closestLocal.x
  const dy = P.y - closestLocal.y
  return {
    distanceM: Math.hypot(dx, dy),
    closest: fromLocalMeters(closestLocal, a),
  }
}
