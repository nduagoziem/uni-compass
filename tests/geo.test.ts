import { describe, it, expect } from 'vitest'
import { distanceM, bearingDeg, angleDelta, compassPoint, polylineLengthM, pointToSegmentM, toLocalMeters, fromLocalMeters, formatDistance, formatDuration } from '@/lib/geo'

const unilag = { lat: 6.5158, lng: 3.8951 } // near main gate, University of Lagos
const yaba = { lat: 6.5095, lng: 3.9022 } // across the lagoon, ~1.7 km east-southeast

describe('geo', () => {
  it('computes plausible walking distances', () => {
    const d = distanceM(unilag, yaba)
    expect(d).toBeGreaterThan(1200)
    expect(d).toBeLessThan(2200)
  })

  it('distance to self is zero', () => {
    expect(distanceM(unilag, unilag)).toBe(0)
  })

  it('bearing is 0 due north, 90 due east', () => {
    expect(bearingDeg({ lat: 0, lng: 0 }, { lat: 1, lng: 0 })).toBeCloseTo(0)
    expect(bearingDeg({ lat: 0, lng: 0 }, { lat: 0, lng: 1 })).toBeCloseTo(90)
    expect(bearingDeg({ lat: 0, lng: 0 }, { lat: -1, lng: 0 })).toBeCloseTo(180)
  })

  it('angleDelta wraps correctly', () => {
    expect(angleDelta(350, 10)).toBe(20)
    expect(angleDelta(10, 350)).toBe(-20)
    expect(angleDelta(0, 180)).toBe(180)
  })

  it('compassPoint names 16-wind roses', () => {
    expect(compassPoint(0)).toBe('N')
    expect(compassPoint(45)).toBe('NE')
    expect(compassPoint(270)).toBe('W')
  })

  it('polyline length sums segments', () => {
    const pts = [{ lat: 0, lng: 0 }, { lat: 0, lng: 0.001 }, { lat: 0.001, lng: 0.001 }]
    const total = polylineLengthM(pts)
    expect(total).toBeGreaterThan(200)
    expect(total).toBeLessThan(300)
  })

  it('pointToSegmentM projects onto segment', () => {
    const a = { lat: 0, lng: 0 }
    const b = { lat: 0, lng: 0.01 }
    const p = { lat: 0.001, lng: 0.005 }
    const { distanceM: d, closest } = pointToSegmentM(p, a, b)
    expect(d).toBeGreaterThan(100)
    expect(d).toBeLessThan(120)
    expect(closest.lat).toBeCloseTo(0, 5)
  })

  it('local meter round-trips', () => {
    const origin = { lat: 6.5, lng: 3.4 }
    const p = { lat: 6.51, lng: 3.41 }
    const v = toLocalMeters(p, origin)
    const back = fromLocalMeters(v, origin)
    expect(back.lat).toBeCloseTo(p.lat, 6)
    expect(back.lng).toBeCloseTo(p.lng, 6)
  })

  it('formats for humans', () => {
    expect(formatDistance(450)).toBe('450 m')
    expect(formatDistance(1234)).toBe('1.2 km')
    expect(formatDuration(240)).toBe('4 min')
    expect(formatDuration(4200)).toBe('1 h 10 min')
  })
})
